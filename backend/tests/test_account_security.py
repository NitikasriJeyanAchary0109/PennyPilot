"""Throttling of sign-up / Google / refresh, change-password, and e-mail password reset."""

import logging

import pytest
from app.models.models import PasswordReset, UserSession
from app.services import mailer
from fastapi import HTTPException

PASSWORD = "longenough1"


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def sign_in(client, email="acct@test.com", password=PASSWORD):
    client.post(
        "/api/auth/register",
        json={"full_name": "Acc Ount", "email": email, "password": password},
    )
    res = client.post(
        "/api/auth/login/json", json={"email": email, "password": password}
    )
    assert res.status_code == 200
    return res.json()


# ----------------------------- throttling ---------------------------------


def test_register_is_throttled_per_address(client):
    codes = [
        client.post(
            "/api/auth/register",
            json={
                "full_name": "Spam Bot",
                "email": f"bot{i}@test.com",
                "password": PASSWORD,
            },
        ).status_code
        for i in range(11)
    ]
    assert codes[:10] == [201] * 10
    assert codes[10] == 429


def test_register_duplicate_probing_is_throttled_too(client):
    sign_in(client, "taken@test.com")  # 1 attempt
    codes = [
        client.post(
            "/api/auth/register",
            json={
                "full_name": "Probe",
                "email": "taken@test.com",
                "password": PASSWORD,
            },
        ).status_code
        for _ in range(10)
    ]
    assert codes[:9] == [400] * 9
    assert codes[9] == 429


def test_garbage_refresh_tokens_are_throttled(client):
    codes = [
        client.post(
            "/api/auth/refresh", json={"refresh_token": f"not-a-real-token-{i:04d}x"}
        )
        for i in range(21)
    ]
    assert [r.status_code for r in codes[:20]] == [401] * 20
    assert codes[20].status_code == 429
    assert "Retry-After" in codes[20].headers


def test_a_good_refresh_is_not_counted_against_the_caller(client):
    body = sign_in(client)
    token = body["refresh_token"]
    for _ in range(25):
        res = client.post("/api/auth/refresh", json={"refresh_token": token})
        assert res.status_code == 200
        token = res.json()["refresh_token"]


def test_rejected_google_tokens_are_throttled(client, monkeypatch):
    def reject(_token):
        raise HTTPException(status_code=401, detail="bad token")

    monkeypatch.setattr("app.routers.auth.verify_google_id_token", reject)
    codes = [
        client.post("/api/auth/google", json={"id_token": "x" * 20}).status_code
        for _ in range(11)
    ]
    assert codes[:10] == [401] * 10
    assert codes[10] == 429


# ---------------------------- change password -----------------------------


def test_change_password_signs_out_other_devices_but_not_this_one(client, db):
    first = sign_in(client, "chg@test.com")
    second = client.post(
        "/api/auth/login/json", json={"email": "chg@test.com", "password": PASSWORD}
    ).json()

    res = client.post(
        "/api/auth/change-password",
        json={"current_password": PASSWORD, "new_password": "brandnewpass9"},
        headers=bearer(first["access_token"]),
    )
    assert res.status_code == 204

    assert (
        client.get("/api/auth/me", headers=bearer(first["access_token"])).status_code
        == 200
    )
    assert (
        client.get("/api/auth/me", headers=bearer(second["access_token"])).status_code
        == 401
    )
    assert (
        client.post(
            "/api/auth/refresh", json={"refresh_token": second["refresh_token"]}
        ).status_code
        == 401
    )
    old = client.post(
        "/api/auth/login/json", json={"email": "chg@test.com", "password": PASSWORD}
    )
    new = client.post(
        "/api/auth/login/json",
        json={"email": "chg@test.com", "password": "brandnewpass9"},
    )
    assert old.status_code == 401 and new.status_code == 200


def test_change_password_needs_the_current_password_and_a_long_new_one(client):
    body = sign_in(client, "chg2@test.com")
    headers = bearer(body["access_token"])
    wrong = client.post(
        "/api/auth/change-password",
        json={"current_password": "nope-nope-1", "new_password": "brandnewpass9"},
        headers=headers,
    )
    short = client.post(
        "/api/auth/change-password",
        json={"current_password": PASSWORD, "new_password": "short"},
        headers=headers,
    )
    anon = client.post(
        "/api/auth/change-password",
        json={"current_password": PASSWORD, "new_password": "brandnewpass9"},
    )
    assert (wrong.status_code, short.status_code, anon.status_code) == (400, 422, 401)


def test_wrong_current_password_is_throttled(client):
    body = sign_in(client, "chg3@test.com")
    headers = bearer(body["access_token"])
    codes = [
        client.post(
            "/api/auth/change-password",
            json={"current_password": "wrong-wrong-1", "new_password": "brandnewpass9"},
            headers=headers,
        ).status_code
        for _ in range(9)
    ]
    assert codes[:8] == [400] * 8
    assert codes[8] == 429


# ------------------------------ password reset ----------------------------


@pytest.fixture
def sent_mail(monkeypatch):
    sent = []
    monkeypatch.setattr(
        "app.routers.auth.send_email",
        lambda to, subject, body: sent.append((to, subject, body)) or True,
    )
    return sent


def code_from(mail):
    return mail[-1][2].split("code is: ")[1].split()[0]


def test_forgot_password_answers_the_same_for_unknown_addresses(client, sent_mail):
    sign_in(client, "known@test.com")
    known = client.post("/api/auth/forgot-password", json={"email": "known@test.com"})
    unknown = client.post("/api/auth/forgot-password", json={"email": "ghost@test.com"})
    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert [m[0] for m in sent_mail] == ["known@test.com"]


def test_reset_flow_sets_new_password_and_signs_out_everywhere(client, db, sent_mail):
    body = sign_in(client, "reset@test.com")
    client.post("/api/auth/forgot-password", json={"email": "reset@test.com"})
    code = code_from(sent_mail)

    stored = db.query(PasswordReset).one()
    assert code not in stored.token_hash and len(stored.token_hash) == 64

    res = client.post(
        "/api/auth/reset-password", json={"code": code, "new_password": "afterreset77"}
    )
    assert res.status_code == 204
    assert (
        client.get("/api/auth/me", headers=bearer(body["access_token"])).status_code
        == 401
    )
    assert db.query(UserSession).filter(UserSession.revoked_at.is_(None)).count() == 0
    ok = client.post(
        "/api/auth/login/json",
        json={"email": "reset@test.com", "password": "afterreset77"},
    )
    assert ok.status_code == 200


def test_reset_code_works_once(client, sent_mail):
    sign_in(client, "once@test.com")
    client.post("/api/auth/forgot-password", json={"email": "once@test.com"})
    code = code_from(sent_mail)
    first = client.post(
        "/api/auth/reset-password", json={"code": code, "new_password": "afterreset77"}
    )
    second = client.post(
        "/api/auth/reset-password",
        json={"code": code, "new_password": "another-pass-1"},
    )
    assert (first.status_code, second.status_code) == (204, 400)


def test_expired_and_invalid_codes_are_rejected(client, db, sent_mail):
    import datetime

    sign_in(client, "exp@test.com")
    client.post("/api/auth/forgot-password", json={"email": "exp@test.com"})
    code = code_from(sent_mail)
    db.query(PasswordReset).update(
        {"expires_at": datetime.datetime.utcnow() - datetime.timedelta(minutes=1)}
    )
    db.commit()
    expired = client.post(
        "/api/auth/reset-password", json={"code": code, "new_password": "afterreset77"}
    )
    bogus = client.post(
        "/api/auth/reset-password",
        json={"code": "ZZZZZZZZZZZZ", "new_password": "afterreset77"},
    )
    short = client.post(
        "/api/auth/reset-password", json={"code": code, "new_password": "tiny"}
    )
    assert (expired.status_code, bogus.status_code, short.status_code) == (
        400,
        400,
        422,
    )


def test_guessing_reset_codes_is_throttled(client):
    codes = [
        client.post(
            "/api/auth/reset-password",
            json={"code": f"guess-{i:06d}", "new_password": "afterreset77"},
        ).status_code
        for i in range(9)
    ]
    assert codes[:8] == [400] * 8
    assert codes[8] == 429


def test_reset_requests_are_throttled(client, sent_mail):
    sign_in(client, "flood@test.com")
    codes = [
        client.post(
            "/api/auth/forgot-password", json={"email": "flood@test.com"}
        ).status_code
        for _ in range(6)
    ]
    assert codes[:5] == [202] * 5
    assert codes[5] == 429
    assert len(sent_mail) == 5


def test_google_only_accounts_get_no_reset_mail(client, db, sent_mail):
    from app.models.models import User

    db.add(
        User(
            full_name="G User",
            email="g@test.com",
            password_hash=None,
            role="student",
            oauth_provider="google",
        )
    )
    db.commit()
    res = client.post("/api/auth/forgot-password", json={"email": "g@test.com"})
    assert res.status_code == 202 and sent_mail == []


# --------------------------------- mailer ---------------------------------


def test_mailer_logs_in_development_and_stays_quiet_in_production(monkeypatch, caplog):
    monkeypatch.setattr(mailer.settings, "SMTP_HOST", "")
    monkeypatch.setattr(mailer.settings, "ENVIRONMENT", "development")
    with caplog.at_level(logging.INFO, logger="pennypilot.mailer"):
        assert mailer.send_email("a@b.com", "Hi", "code is: ABC") is False
    assert "code is: ABC" in caplog.text

    caplog.clear()
    monkeypatch.setattr(mailer.settings, "ENVIRONMENT", "production")
    with caplog.at_level(logging.INFO, logger="pennypilot.mailer"):
        mailer.send_email("a@b.com", "Hi", "code is: ABC")
    assert "ABC" not in caplog.text


def test_mailer_sends_through_smtp(monkeypatch):
    calls = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            calls["host"] = (host, port)

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def starttls(self):
            calls["tls"] = True

        def login(self, user, password):
            calls["login"] = (user, password)

        def send_message(self, message):
            calls["to"] = message["To"]

    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(mailer.settings, "SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr(mailer.settings, "SMTP_USER", "u")
    monkeypatch.setattr(mailer.settings, "SMTP_PASSWORD", "p")
    assert mailer.send_email("to@x.com", "S", "B") is True
    assert calls["to"] == "to@x.com" and calls["tls"] and calls["login"] == ("u", "p")


def test_mailer_reports_failure_instead_of_raising(monkeypatch):
    def boom(*a, **k):
        raise OSError("no route")

    monkeypatch.setattr(mailer.smtplib, "SMTP", boom)
    monkeypatch.setattr(mailer.settings, "SMTP_HOST", "smtp.example.com")
    assert mailer.send_email("to@x.com", "S", "B") is False


# ----------------------------------- CORS ---------------------------------


def test_local_origins_are_not_allowed_in_production():
    from app.main import local_dev_origin_regex

    assert local_dev_origin_regex("production") is None
    regex = local_dev_origin_regex("development")
    import re

    assert re.match(regex, "http://localhost:8081")
    assert not re.match(regex, "http://evil.example.com")


# ------------------- recategorise, goal edit/delete, notifications -------------------


@pytest.fixture
def headers(student_token):
    return bearer(student_token)


def _tx(client, headers, merchant, category="Shopping", amount=120):
    res = client.post(
        "/api/transactions/",
        json={
            "amount": amount,
            "category": category,
            "merchant": merchant,
            "type": "debit",
            "apply_roundup": False,
        },
        headers=headers,
    )
    assert res.status_code == 201, res.text
    return res.json()["transaction"]["id"]


def test_recategorising_can_fix_every_transaction_from_that_merchant(
    client, student_user, headers
):
    first = _tx(client, headers, "Chai Point")
    second = _tx(client, headers, "chai point")
    other = _tx(client, headers, "Bookshop")

    res = client.put(
        f"/api/transactions/{first}?apply_to_merchant=true",
        json={"category": "Food"},
        headers=headers,
    )
    assert res.status_code == 200 and res.json()["category"] == "Food"

    by_id = {
        t["id"]: t["category"]
        for t in client.get("/api/transactions/", headers=headers).json()
    }
    assert by_id[first] == by_id[second] == "Food"
    assert by_id[other] == "Shopping"


def test_recategorising_one_transaction_leaves_the_others(
    client, student_user, headers
):
    first = _tx(client, headers, "Chai Point")
    second = _tx(client, headers, "Chai Point")
    client.put(f"/api/transactions/{first}", json={"category": "Food"}, headers=headers)
    by_id = {
        t["id"]: t["category"]
        for t in client.get("/api/transactions/", headers=headers).json()
    }
    assert by_id[first] == "Food" and by_id[second] == "Shopping"


def test_merchant_wide_recategorise_never_touches_other_users(
    client, db, student_user, headers
):
    from app.models.models import Transaction, User
    from app.utils.security import get_password_hash

    mine = _tx(client, headers, "Chai Point")
    stranger = User(
        full_name="Other Person",
        email="other-person@test.com",
        password_hash=get_password_hash(PASSWORD),
        role="student",
    )
    db.add(stranger)
    db.commit()
    db.add(
        Transaction(
            user_id=stranger.user_id,
            amount=50,
            category="Shopping",
            merchant="Chai Point",
            type="debit",
        )
    )
    db.commit()

    client.put(
        f"/api/transactions/{mine}?apply_to_merchant=true",
        json={"category": "Food"},
        headers=headers,
    )
    theirs = db.query(Transaction).filter(Transaction.user_id == stranger.user_id).one()
    assert theirs.category == "Shopping"


def test_notifications_can_be_deleted_one_by_one_or_all_at_once(
    client, db, student_user, headers
):
    from app.models.models import Notification

    ids = []
    for i in range(3):
        n = Notification(
            user_id=student_user.user_id,
            title=f"note {i}",
            message=f"note {i}",
            status="unread",
        )
        db.add(n)
        db.commit()
        ids.append(n.notif_id)

    assert (
        client.delete(f"/api/notifications/{ids[0]}", headers=headers).status_code
        == 204
    )
    assert (
        client.delete(f"/api/notifications/{ids[0]}", headers=headers).status_code
        == 404
    )
    assert len(client.get("/api/notifications/", headers=headers).json()) == 2

    cleared = client.delete("/api/notifications/", headers=headers)
    assert cleared.json() == {"removed": 2}
    assert client.get("/api/notifications/", headers=headers).json() == []


def test_one_student_cannot_delete_anothers_notification(
    client, db, student_user, headers
):
    from app.models.models import Notification, User

    stranger = User(
        full_name="Other", email="o2@test.com", password_hash="x", role="student"
    )
    db.add(stranger)
    db.commit()
    note = Notification(
        user_id=stranger.user_id, title="private", message="private", status="unread"
    )
    db.add(note)
    db.commit()
    assert (
        client.delete(
            f"/api/notifications/{note.notif_id}", headers=headers
        ).status_code
        == 404
    )
    assert (
        db.query(Notification).filter(Notification.notif_id == note.notif_id).count()
        == 1
    )


# ------------------------------- wellness vs income -------------------------------


def test_wellness_score_is_relative_to_recorded_income(
    client, db, student_user, headers
):
    from app.models.models import Savings, Transaction

    def post_score():
        res = client.post(
            "/api/wellness/score", json={"timeframe_days": 30}, headers=headers
        )
        assert res.status_code == 200, res.text
        return res.json()

    # No income recorded: fixed benchmarks, and the summary says so.
    db.add(
        Transaction(
            user_id=student_user.user_id,
            amount=2000,
            category="Food",
            merchant="Mess",
            type="debit",
        )
    )
    db.add(Savings(user_id=student_user.user_id, amount=1000, source="manual"))
    db.commit()
    without_income = post_score()
    assert "No income was recorded" in without_income["ai_summary"]

    # Same behaviour with a ₹5,000 monthly allowance recorded: much healthier.
    db.add(
        Transaction(
            user_id=student_user.user_id,
            amount=5000,
            category="Allowance",
            merchant="Parents",
            type="credit",
        )
    )
    db.commit()
    with_income = post_score()
    assert "No income was recorded" not in with_income["ai_summary"]
    assert with_income["health_score"] > without_income["health_score"]
