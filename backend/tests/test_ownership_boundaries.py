"""One student can never read or change another student's data.

Every record endpoint filters by the signed-in user. A missing filter would not
fail any happy-path test, so each kind of record is checked here from the
outside: the owner creates it, a second student tries to use it by id.
"""

import datetime

import pytest
from app.models.models import User
from app.utils.security import create_access_token, get_password_hash


@pytest.fixture
def owner_headers(student_token):
    return {"Authorization": f"Bearer {student_token}"}


@pytest.fixture
def intruder_headers(db):
    intruder = User(
        full_name="Other Student",
        email="intruder@test.com",
        password_hash=get_password_hash("password123"),
        role="student",
        created_at=datetime.datetime.utcnow(),
        updated_at=datetime.datetime.utcnow(),
    )
    db.add(intruder)
    db.commit()
    db.refresh(intruder)
    token = create_access_token(
        data={"sub": intruder.email, "role": "student", "user_id": intruder.user_id}
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def owned(client, owner_headers):
    """A goal, a purchase that rounded up into it, a budget and a deposit."""
    goal = client.post(
        "/api/goals/",
        json={"title": "Laptop", "target_amount": 40000},
        headers=owner_headers,
    ).json()
    tx = client.post(
        "/api/transactions/",
        json={"amount": 127.60, "category": "Food", "merchant": "Canteen"},
        headers=owner_headers,
    ).json()["transaction"]
    budget = client.post(
        "/api/budgets/",
        json={"category": "Food", "limit_amount": 3000},
        headers=owner_headers,
    ).json()
    deposit = client.post(
        "/api/savings/manual",
        json={"amount": 200, "source": "manual", "goal_id": goal["id"]},
        headers=owner_headers,
    ).json()
    return {
        "goal": goal["id"],
        "tx": tx["id"],
        "budget": budget["id"],
        "deposit": deposit["id"],
    }


@pytest.mark.parametrize(
    "method, path, body",
    [
        ("get", "/api/transactions/{tx}", None),
        ("put", "/api/transactions/{tx}", {"category": "Shopping"}),
        ("delete", "/api/transactions/{tx}", None),
        ("post", "/api/transactions/{tx}/explanation", None),
        ("get", "/api/goals/{goal}", None),
        ("put", "/api/goals/{goal}", {"title": "Mine now"}),
        ("delete", "/api/goals/{goal}?force=true", None),
        ("post", "/api/goals/{goal}/withdraw", {"amount": 1, "reason": "Medical"}),
        ("get", "/api/calculations/goal-feasibility/{goal}", None),
        ("get", "/api/budgets/{budget}", None),
        ("put", "/api/budgets/{budget}", {"limit_amount": 1}),
        ("delete", "/api/budgets/{budget}", None),
        ("put", "/api/savings/{deposit}", {"amount": 1}),
        ("delete", "/api/savings/{deposit}", None),
        (
            "post",
            "/api/savings/manual",
            {"amount": 50, "source": "manual", "goal_id": "{goal}"},
        ),
    ],
)
def test_another_students_record_is_not_found(
    client, owned, intruder_headers, method, path, body
):
    url = path.format(**owned)
    if body is not None:
        body = {
            k: (
                int(v.format(**owned))
                if isinstance(v, str) and v.startswith("{")
                else v
            )
            for k, v in body.items()
        }
    response = getattr(client, method)(
        url, headers=intruder_headers, **({"json": body} if body is not None else {})
    )
    # 404, not 403: the response must not even confirm the record exists.
    assert response.status_code == 404, (method, url, response.text)


def test_failed_attempts_leave_the_owners_records_untouched(
    client, owned, owner_headers, intruder_headers
):
    client.delete(f"/api/transactions/{owned['tx']}", headers=intruder_headers)
    client.post(
        f"/api/goals/{owned['goal']}/withdraw",
        json={"amount": 100, "reason": "Medical"},
        headers=intruder_headers,
    )

    tx = client.get(f"/api/transactions/{owned['tx']}", headers=owner_headers).json()
    goal = client.get(f"/api/goals/{owned['goal']}", headers=owner_headers).json()
    assert tx["is_deleted"] is False
    # ₹0.40 round-up + ₹200 deposit, nothing withdrawn.
    assert float(goal["current_amount"]) == pytest.approx(200.40)


@pytest.mark.parametrize(
    "path",
    [
        "/api/transactions/",
        "/api/goals/",
        "/api/budgets/",
        "/api/savings/",
        "/api/roundups/",
        "/api/notifications/",
    ],
)
def test_lists_only_ever_show_your_own_rows(client, owned, intruder_headers, path):
    response = client.get(path, headers=intruder_headers)
    assert response.status_code == 200
    assert response.json() == []


def test_summaries_do_not_count_other_students_money(client, owned, intruder_headers):
    summary = client.get("/api/savings/summary", headers=intruder_headers).json()
    stats = client.get("/api/roundups/stats", headers=intruder_headers).json()
    assert float(summary["total_saved"]) == 0
    assert float(stats["total_saved"]) == 0
    assert stats["roundup_transactions_count"] == 0
