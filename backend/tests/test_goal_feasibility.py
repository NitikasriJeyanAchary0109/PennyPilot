"""GET /api/calculations/goal-feasibility/{id}: the weekly amount a goal needs."""

import datetime
from decimal import Decimal

import pytest
from app.models.models import Goal, Savings

NOW = datetime.datetime.utcnow()


@pytest.fixture
def headers(student_token):
    return {"Authorization": f"Bearer {student_token}"}


def make_goal(db, user, current="100.00", target="1000.00", days=120):
    goal = Goal(
        user_id=user.user_id,
        title="Emergency Fund",
        target_amount=Decimal(target),
        current_amount=Decimal(current),
        target_date=NOW + datetime.timedelta(days=days) if days is not None else None,
        status="active",
    )
    db.add(goal)
    db.commit()
    return goal


def save(db, user, goal, amount, days_ago=3):
    db.add(
        Savings(
            user_id=user.user_id,
            goal_id=goal.id,
            amount=Decimal(amount),
            source="manual",
            created_at=NOW - datetime.timedelta(days=days_ago),
        )
    )
    db.commit()


def feasibility(client, headers, goal):
    return client.get(f"/api/calculations/goal-feasibility/{goal.id}", headers=headers)


def test_behind_when_nothing_has_been_saved_recently(client, db, student_user, headers):
    goal = make_goal(db, student_user)
    body = feasibility(client, headers, goal).json()
    assert body["status"] == "behind"
    assert body["remaining_amount"] == "900.00"
    assert body["required_weekly_savings"] != "0.00"
    assert body["current_weekly_savings_rate"] == "0.00"


def test_ahead_when_saving_faster_than_required(client, db, student_user, headers):
    goal = make_goal(db, student_user)
    save(db, student_user, goal, "900")
    assert feasibility(client, headers, goal).json()["status"] == "ahead"


def test_a_goal_already_met_is_ahead_with_nothing_required(
    client, db, student_user, headers
):
    goal = make_goal(db, student_user, current="1000.00")
    body = feasibility(client, headers, goal).json()
    assert body["status"] == "ahead" and body["required_weekly_savings"] == "0.00"


def test_a_past_deadline_requires_the_whole_remainder(
    client, db, student_user, headers
):
    goal = make_goal(db, student_user, days=-5)
    body = feasibility(client, headers, goal).json()
    assert body["required_weekly_savings"] == "900.00"


def test_goal_without_a_target_date_is_a_400(client, db, student_user, headers):
    goal = make_goal(db, student_user, days=None)
    assert feasibility(client, headers, goal).status_code == 400


def test_unknown_goal_is_a_404(client, student_user, headers):
    assert (
        client.get(
            "/api/calculations/goal-feasibility/9999", headers=headers
        ).status_code
        == 404
    )
