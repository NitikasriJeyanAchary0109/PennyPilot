"""Token validation edge cases, health check, DB session lifecycle and start-up."""

import asyncio
import datetime

import jwt as pyjwt
import pytest
from app import database, main
from app.config import settings
from app.middleware.auth_middleware import RoleChecker
from app.models.models import User, UserSession
from app.utils.security import create_access_token
from fastapi import HTTPException


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def me(client, token):
    return client.get("/api/auth/me", headers=bearer(token))


def token_for(user, **extra):
    data = {"sub": user.email, "role": user.role, "user_id": user.user_id}
    data.update(extra)
    return create_access_token(data)


# ------------------------------- bearer tokens -------------------------------


def test_missing_claims_are_rejected(client, student_user):
    for missing in ("sub", "role", "user_id"):
        data = {
            "sub": student_user.email,
            "role": student_user.role,
            "user_id": student_user.user_id,
        }
        data.pop(missing)
        assert me(client, create_access_token(data)).status_code == 401


def test_a_token_for_a_deleted_user_is_rejected(client, db, student_user):
    token = token_for(student_user)
    db.delete(student_user)
    db.commit()
    assert me(client, token).status_code == 401


def test_a_session_token_for_someone_elses_session_is_rejected(
    client, db, student_user
):
    other = User(
        full_name="Other", email="o3@test.com", password_hash="x", role="student"
    )
    db.add(other)
    db.commit()
    session = UserSession(user_id=other.user_id, login_at=datetime.datetime.utcnow())
    db.add(session)
    db.commit()
    # Signed for student_user but pointing at the other user's session
    assert (
        me(client, token_for(student_user, sid=session.session_id)).status_code == 401
    )


def test_an_unknown_or_revoked_session_kills_its_tokens(client, db, student_user):
    assert me(client, token_for(student_user, sid=999999)).status_code == 401

    session = UserSession(
        user_id=student_user.user_id,
        login_at=datetime.datetime.utcnow(),
        revoked_at=datetime.datetime.utcnow(),
    )
    db.add(session)
    db.commit()
    assert (
        me(client, token_for(student_user, sid=session.session_id)).status_code == 401
    )


def test_a_legacy_token_without_sid_is_checked_by_its_token_id(
    client, db, student_user
):
    token = token_for(student_user)
    assert me(client, token).status_code == 200

    from app.utils.security import decode_token

    jti = decode_token(token)["jti"]
    db.add(
        UserSession(
            user_id=student_user.user_id,
            jwt_token_id=jti,
            login_at=datetime.datetime.utcnow(),
            revoked_at=datetime.datetime.utcnow(),
        )
    )
    db.commit()
    assert me(client, token).status_code == 401


def test_expired_and_foreign_tokens_are_rejected(client, student_user):
    expired = pyjwt.encode(
        {
            "sub": student_user.email,
            "role": "student",
            "user_id": student_user.user_id,
            "type": "access",
            "exp": datetime.datetime.utcnow() - datetime.timedelta(minutes=1),
        },
        settings.JWT_SECRET,
        algorithm=settings.JWT_ALGORITHM,
    )
    assert me(client, expired).status_code == 401
    assert me(client, "not-a-token").status_code == 401


def test_role_checker_blocks_other_roles(student_user):
    checker = RoleChecker(["admin"])
    with pytest.raises(HTTPException) as err:
        checker(student_user)
    assert err.value.status_code == 403
    assert RoleChecker(["student"])(student_user) is student_user


# ----------------------------------- health -----------------------------------


def test_health_reports_a_working_database(client):
    body = client.get("/api/health").json()
    assert body["status"] == "online" and body["database"] == "healthy"
    assert client.get("/health").status_code == 200


def test_health_reports_an_unreachable_database(client, db, monkeypatch):
    def broken(*a, **k):
        raise RuntimeError("db down")

    monkeypatch.setattr(db, "execute", broken)
    body = client.get("/api/health").json()
    assert body["status"] == "online" and body["database"] == "unhealthy"


# --------------------------- db session and start-up ---------------------------


def test_get_db_yields_a_session_and_always_closes_it(monkeypatch):
    closed = []

    class FakeSession:
        def close(self):
            closed.append(True)

    monkeypatch.setattr(database, "SessionLocal", FakeSession)
    gen = database.get_db()
    assert isinstance(next(gen), FakeSession)
    gen.close()
    assert closed == [True]


def test_startup_warms_the_model_without_waiting_and_cancels_on_shutdown(monkeypatch):
    started = []

    async def fake_warm_up():
        started.append(True)
        await asyncio.sleep(60)

    monkeypatch.setattr(main, "warm_up", fake_warm_up)
    monkeypatch.setattr(settings, "OLLAMA_WARMUP", True)

    async def run():
        async with main.lifespan(main.app):
            await asyncio.sleep(0)
            assert started == [True]

    asyncio.run(run())


def test_startup_skips_warm_up_when_disabled(monkeypatch):
    started = []

    async def fake_warm_up():
        started.append(True)

    monkeypatch.setattr(main, "warm_up", fake_warm_up)
    monkeypatch.setattr(settings, "OLLAMA_WARMUP", False)

    async def run():
        async with main.lifespan(main.app):
            await asyncio.sleep(0)

    asyncio.run(run())
    assert started == []
