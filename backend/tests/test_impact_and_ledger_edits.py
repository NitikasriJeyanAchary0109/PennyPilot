"""Purchase and pause impact wording, savings-ledger edits, goal creation, CSV edges.

The negotiator's "goal impact" sentence is computed by code and handed to the
model as a fact, so its wording is checked here for every case. The model is
replaced by a fixed reply.
"""

import datetime
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest
from app.models.models import Goal, Savings, Transaction, User
from app.services.csv_parser import parse_transactions_csv
from app.utils.security import get_password_hash


@pytest.fixture
def headers(student_token):
    return {"Authorization": f"Bearer {student_token}"}


@pytest.fixture
def saving_1000_a_month(db, student_user):
    """A goal 9 months from done at ₹1000/month (₹9000 left)."""
    goal = Goal(
        user_id=student_user.user_id,
        title="Laptop",
        target_amount=Decimal("10000.00"),
        current_amount=Decimal("1000.00"),
    )
    db.add(goal)
    db.add(
        Savings(
            user_id=student_user.user_id, amount=Decimal("1000.00"), source="manual"
        )
    )
    db.commit()
    return goal


def _impact(client, headers, price, kind="purchase"):
    with patch("app.routers.negotiator.call_llama", new_callable=AsyncMock) as model:
        model.return_value = "Think it over."
        response = client.post(
            "/api/negotiator/evaluate",
            json={
                "price": price,
                "category": "Electronics",
                "description": "Item",
                "kind": kind,
            },
            headers=headers,
        )
    assert response.status_code == 200, response.text
    return response.json()["goal_impact"]


# ------------------------------------------------------------ purchase impact
def test_without_a_goal_the_impact_says_so(client, headers):
    assert _impact(client, headers, 500) == "no active savings goals set"


@pytest.mark.parametrize(
    "price, expected",
    [
        (100, "delays 'Laptop' goal by ~3 days"),
        (3000, "delays 'Laptop' goal by ~3.0 months"),
        (0.01, "no meaningful delay to 'Laptop' goal"),
        (200000, "would push the 'Laptop' goal out of reach"),
    ],
)
def test_purchase_impact_is_worded_from_the_computed_delay(
    client, headers, saving_1000_a_month, price, expected
):
    assert expected in _impact(client, headers, price)


def test_the_most_progressed_goal_is_the_one_described(
    client, db, student_user, headers, saving_1000_a_month
):
    db.add(
        Goal(
            user_id=student_user.user_id,
            title="Trip",
            target_amount=5000,
            current_amount=50,
        )
    )
    db.commit()
    assert "'Laptop'" in _impact(client, headers, 100)


# --------------------------------------------------------------- pause impact
def test_pausing_a_subscription_reaches_the_goal_sooner(
    client, headers, saving_1000_a_month
):
    # ₹1500/month instead of ₹1000: 6 months instead of 9, i.e. 90 days sooner.
    assert _impact(client, headers, 500, kind="pause") == (
        "reaches 'Laptop' goal about 90 days sooner"
    )


def test_pausing_gives_a_goal_with_no_savings_its_first_date(
    client, db, student_user, headers
):
    db.add(Goal(user_id=student_user.user_id, title="Laptop", target_amount=9000))
    db.commit()

    impact = _impact(client, headers, 500, kind="pause")

    assert "currently has no projected date" in impact
    assert "would give it one" in impact


def test_a_tiny_pause_still_gives_no_date(client, db, student_user, headers):
    db.add(Goal(user_id=student_user.user_id, title="Laptop", target_amount=90000))
    db.commit()
    assert (
        _impact(client, headers, 1, kind="pause")
        == "'Laptop' goal still has no projected date"
    )


def test_pausing_without_a_goal_says_there_is_nothing_to_speed_up(client, headers):
    assert "no goal to speed up" in _impact(client, headers, 300, kind="pause")


# --------------------------------------------------------------- subscriptions
def _charge(db, user, merchant, category, day):
    db.add(
        Transaction(
            user_id=user.user_id,
            amount=Decimal("199.00"),
            merchant=merchant,
            category=category,
            type="debit",
            transaction_date=datetime.datetime(2026, 10, day, 9, 0),
        )
    )
    db.commit()


@pytest.mark.parametrize(
    "day, ordinal", [(1, "1st"), (12, "12th"), (13, "13th"), (22, "22nd")]
)
def test_a_streaming_charge_is_listed_with_its_billing_day(
    client, db, student_user, headers, day, ordinal
):
    _charge(db, student_user, "Crunchyroll", "Streaming", day)

    subs = client.get("/api/negotiator/subscriptions", headers=headers).json()

    assert [s["name"] for s in subs] == ["Crunchyroll"]
    assert subs[0]["billing_date"] == f"around the {ordinal} of each month"
    assert float(subs[0]["annual_cost"]) == 199 * 12


def test_rescanning_with_no_subscriptions_says_how_to_get_some(client, headers):
    body = client.post("/api/negotiator/subscriptions/sync", headers=headers).json()
    assert body["synced_count"] == 0
    assert "Log or import them" in body["message"]


# --------------------------------------------------------- savings ledger edits
@pytest.fixture
def deposit(client, headers):
    goal = client.post(
        "/api/goals/", json={"title": "Bike", "target_amount": 100}, headers=headers
    ).json()
    saved = client.post(
        "/api/savings/manual",
        json={"amount": 100, "source": "manual", "goal_id": goal["id"]},
        headers=headers,
    ).json()
    return goal["id"], saved["id"]


def test_a_withdrawal_entry_cannot_be_edited(client, db, headers, deposit):
    goal_id, _ = deposit
    client.post(
        f"/api/goals/{goal_id}/withdraw",
        json={"amount": 10, "reason": "Medical"},
        headers=headers,
    )
    withdrawal = db.query(Savings).filter(Savings.source == "withdrawal").one()

    response = client.put(
        f"/api/savings/{withdrawal.id}", json={"amount": 1}, headers=headers
    )

    assert response.status_code == 409


def test_a_deposit_cannot_be_edited_down_to_nothing(client, headers, deposit):
    _, saving_id = deposit
    response = client.put(
        f"/api/savings/{saving_id}", json={"amount": 0}, headers=headers
    )
    assert response.status_code == 400


def test_a_deposit_cannot_be_moved_to_someone_elses_goal(client, db, headers, deposit):
    _, saving_id = deposit
    other = User(
        full_name="Other",
        email="other@test.com",
        password_hash=get_password_hash("x" * 10),
    )
    db.add(other)
    db.commit()
    their_goal = Goal(user_id=other.user_id, title="Theirs", target_amount=500)
    db.add(their_goal)
    db.commit()

    response = client.put(
        f"/api/savings/{saving_id}", json={"goal_id": their_goal.id}, headers=headers
    )

    assert response.status_code == 404
    db.refresh(their_goal)
    assert their_goal.current_amount == Decimal("0.00")


def test_deleting_a_deposit_takes_it_off_the_goal_and_reopens_it(
    client, headers, deposit
):
    goal_id, saving_id = deposit
    assert (
        client.get(f"/api/goals/{goal_id}", headers=headers).json()["status"]
        == "completed"
    )

    assert (
        client.delete(f"/api/savings/{saving_id}", headers=headers).status_code == 204
    )

    goal = client.get(f"/api/goals/{goal_id}", headers=headers).json()
    assert float(goal["current_amount"]) == 0
    assert goal["status"] == "active"


# -------------------------------------------------------------- goal creation
@pytest.mark.parametrize(
    "body, detail",
    [
        ({"title": "Bike", "target_amount": 0}, "target_amount must be greater than 0"),
        (
            {
                "title": "Bike",
                "target_amount": 100,
                "target_date": (
                    datetime.datetime.utcnow() - datetime.timedelta(days=1)
                ).isoformat(),
            },
            "target_date must be in the future",
        ),
    ],
)
def test_a_goal_needs_a_positive_target_and_a_future_deadline(
    client, headers, body, detail
):
    response = client.post("/api/goals/", json=body, headers=headers)
    assert response.status_code == 400
    assert detail in response.json()["detail"]


# ------------------------------------------------------------------- CSV edges
def test_an_infinite_amount_is_a_row_error_not_a_stored_value():
    result = parse_transactions_csv(b"amount,description\nInfinity,Glitch\n10.00,Tea\n")
    assert result["failed"] == 1
    assert [row["description"] for row in result["imported"]] == ["Tea"]


def test_a_statement_without_a_description_column_is_refused():
    with pytest.raises(ValueError, match="description"):
        parse_transactions_csv(b"date,amount\n01/10/2026,100.00\n")


def test_a_merchant_column_wins_over_the_guessed_merchant():
    result = parse_transactions_csv(
        b"amount,description,merchant\n250.00,UPI-SWIGGY-5070,Swiggy Instamart\n"
    )
    assert result["imported"][0]["merchant"] == "Swiggy Instamart"


def test_uploading_a_file_that_is_not_a_csv_is_refused(client, headers):
    response = client.post(
        "/api/transactions/upload",
        files={"file": ("statement.pdf", b"%PDF-1.4", "application/pdf")},
        headers=headers,
    )
    assert response.status_code == 400


def test_an_unreadable_csv_is_a_422_and_saves_nothing(
    client, db, student_user, headers
):
    response = client.post(
        "/api/transactions/upload",
        files={"file": ("statement.csv", b"amount,category\n1,Food\n", "text/csv")},
        headers=headers,
    )
    assert response.status_code == 422
    assert "CSV parsing error" in response.json()["detail"]
    assert (
        db.query(Transaction)
        .filter(Transaction.user_id == student_user.user_id)
        .count()
        == 0
    )
