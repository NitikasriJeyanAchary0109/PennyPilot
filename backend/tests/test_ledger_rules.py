"""Ledger rules: goal status changes, notifications, balance estimate, round-up safety.

These helpers in services/ledger.py sit between the pure rule engine and the
routers. They are exercised directly (with the test database) and, where the
behaviour is only visible end to end, through the API.
"""

import datetime
from decimal import Decimal

import pytest
from app.models.models import Goal, Notification, Savings, Transaction
from app.services.ledger import (
    apply_roundup_if_eligible,
    estimate_checking_balance,
    get_period_bounds,
    notify,
    sync_goal_status,
)


@pytest.fixture
def headers(student_token):
    return {"Authorization": f"Bearer {student_token}"}


def _goal(db, user, target="100.00", current="0.00", status="active"):
    goal = Goal(
        user_id=user.user_id,
        title="Bike",
        target_amount=Decimal(target),
        current_amount=Decimal(current),
        status=status,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal


def _tx(db, user, amount, tx_type="debit"):
    tx = Transaction(
        user_id=user.user_id,
        amount=Decimal(amount),
        merchant="Shop",
        category="Food",
        type=tx_type,
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


# ------------------------------------------------------------ goal status
def test_a_deposit_that_fills_a_goal_completes_it(client, headers):
    goal = client.post(
        "/api/goals/", json={"title": "Bike", "target_amount": 100}, headers=headers
    ).json()
    client.post(
        "/api/savings/manual",
        json={"amount": 100, "source": "manual", "goal_id": goal["id"]},
        headers=headers,
    )
    assert client.get(f"/api/goals/{goal['id']}", headers=headers).json()["status"] == (
        "completed"
    )


def test_withdrawing_below_the_target_reopens_a_completed_goal(client, headers):
    goal = client.post(
        "/api/goals/", json={"title": "Bike", "target_amount": 100}, headers=headers
    ).json()
    client.post(
        "/api/savings/manual",
        json={"amount": 100, "source": "manual", "goal_id": goal["id"]},
        headers=headers,
    )

    response = client.post(
        f"/api/goals/{goal['id']}/withdraw",
        json={"amount": 10, "reason": "Medical"},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["goal_status"] == "active"


def test_an_abandoned_goal_is_never_reopened_or_completed(db, student_user):
    goal = _goal(
        db, student_user, target="100.00", current="150.00", status="abandoned"
    )
    sync_goal_status(db, goal)
    assert goal.status == "abandoned"


def test_completing_a_goal_notifies_only_once(db, student_user):
    goal = _goal(db, student_user, target="100.00", current="100.00")
    sync_goal_status(db, goal)
    goal.status = "active"  # e.g. re-opened and filled again before reading it
    sync_goal_status(db, goal)

    notes = (
        db.query(Notification)
        .filter(Notification.user_id == student_user.user_id)
        .filter(Notification.type == "goal_completed")
        .all()
    )
    assert len(notes) == 1


# ---------------------------------------------------------- notifications
def test_identical_unread_notifications_are_not_repeated(db, student_user):
    first = notify(db, student_user.user_id, "budget_exceeded", "Food", "Over by ₹10")
    second = notify(db, student_user.user_id, "budget_exceeded", "Food", "Over by ₹10")
    assert first is not None
    assert second is None


def test_the_same_alert_comes_back_once_the_first_was_read(db, student_user):
    first = notify(db, student_user.user_id, "budget_exceeded", "Food", "Over by ₹10")
    first.status = "read"
    db.commit()
    assert notify(db, student_user.user_id, "budget_exceeded", "Food", "Over by ₹10")


# ------------------------------------------------------------ budget periods
def test_unknown_budget_period_is_rejected():
    with pytest.raises(ValueError):
        get_period_bounds("yearly")


def test_monthly_period_in_december_ends_on_the_last_day_of_the_year():
    start, end = get_period_bounds(
        "monthly", now=datetime.datetime(2026, 12, 31, 23, 0)
    )
    assert start == datetime.datetime(2026, 12, 1)
    assert end.date() == datetime.date(2026, 12, 31)
    assert end < datetime.datetime(2027, 1, 1)


def test_a_weekly_period_starts_on_the_budgets_start_weekday():
    anchor = datetime.datetime(2026, 11, 2, 9, 30)  # a Monday
    start, end = get_period_bounds(
        "weekly", anchor=anchor, now=datetime.datetime(2026, 11, 12, 18, 0)
    )
    assert start == datetime.datetime(2026, 11, 9)
    assert end.date() == datetime.date(2026, 11, 15)


# ----------------------------------------------------- balance estimate
def test_balance_is_unknown_until_some_income_is_recorded(db, student_user):
    _tx(db, student_user, "300.00")
    assert estimate_checking_balance(db, student_user.user_id) is None


def test_balance_is_income_minus_spending_minus_money_kept_in_savings(db, student_user):
    _tx(db, student_user, "1000.00", "credit")
    _tx(db, student_user, "300.00")
    db.add_all(
        [
            Savings(
                user_id=student_user.user_id, amount=Decimal("200.00"), source="manual"
            ),
            # A withdrawal is a negative entry: that money is back in the account.
            Savings(
                user_id=student_user.user_id,
                amount=Decimal("-50.00"),
                source="withdrawal",
            ),
        ]
    )
    db.commit()

    assert estimate_checking_balance(db, student_user.user_id) == Decimal("550.00")


def test_deleted_transactions_do_not_count_towards_the_balance(db, student_user):
    _tx(db, student_user, "1000.00", "credit")
    spent = _tx(db, student_user, "900.00")
    spent.is_deleted = True
    db.commit()
    assert estimate_checking_balance(db, student_user.user_id) == Decimal("1000.00")


# ------------------------------------------------------- round-up safety
def test_round_up_pauses_when_the_balance_is_below_the_safety_line(db, student_user):
    goal = _goal(db, student_user, target="1000.00")
    tx = _tx(db, student_user, "127.60")

    result = apply_roundup_if_eligible(db, tx, goal, checking_balance=Decimal("19.99"))

    assert result["success"] is False
    assert "paused" in result["reason"]
    assert goal.current_amount == Decimal("0.00")
    assert (
        db.query(Savings).filter(Savings.user_id == student_user.user_id).count() == 0
    )


def test_round_up_runs_at_exactly_the_safety_line(db, student_user):
    goal = _goal(db, student_user, target="1000.00")
    tx = _tx(db, student_user, "127.60")

    result = apply_roundup_if_eligible(db, tx, goal, checking_balance=Decimal("20.00"))

    assert result["success"] is True
    assert result["roundup_amount"] == Decimal("0.40")


def test_round_up_is_not_blocked_by_an_unknown_balance(db, student_user):
    goal = _goal(db, student_user, target="1000.00")
    tx = _tx(db, student_user, "127.60")

    result = apply_roundup_if_eligible(db, tx, goal, checking_balance=None)

    assert result["success"] is True
    saved = db.query(Savings).filter(Savings.triggered_by_transaction_id == tx.id).one()
    assert saved.amount == Decimal("0.40")
    assert saved.source == "round_up"
