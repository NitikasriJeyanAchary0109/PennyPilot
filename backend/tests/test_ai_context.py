"""What the model is given, and what happens when it can't answer.

The model only ever sees a short, computed summary of the student's own data.
These tests capture the prompt actually sent (the model itself is replaced) and
check its contents, then check that every AI feature fails without inventing an
answer or leaving half-written records behind.
"""

import datetime
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest
from app.models.models import (
    AIRecommendation,
    Budget,
    ChatHistory,
    Goal,
    Transaction,
    User,
)
from app.services.ai_engine import AIEngineError, UngroundedReplyError
from app.utils.security import get_password_hash

# A question that is not one of the instant answers, so it reaches the model.
OPEN_QUESTION = "Any ideas to cut back on eating out?"


@pytest.fixture
def headers(student_token):
    return {"Authorization": f"Bearer {student_token}"}


def _spend(db, user, merchant, amount, days_ago=0, tx_type="debit", deleted=False):
    db.add(
        Transaction(
            user_id=user.user_id,
            amount=Decimal(amount),
            merchant=merchant,
            category="Food",
            type=tx_type,
            is_deleted=deleted,
            transaction_date=datetime.datetime.utcnow()
            - datetime.timedelta(days=days_ago),
        )
    )
    db.commit()


def _ask(client, headers, reply="Try cooking twice a week."):
    with patch("app.routers.chat.call_llama", new_callable=AsyncMock) as model:
        model.return_value = reply
        response = client.post(
            "/api/chat/", json={"message": OPEN_QUESTION}, headers=headers
        )
    return response, model


def _prompt(model) -> str:
    return model.await_args.kwargs["user_prompt"]


# ------------------------------------------------------------ chat context
def test_the_prompt_carries_the_students_question_goals_and_budget_status(
    client, db, student_user, headers
):
    db.add(
        Goal(
            user_id=student_user.user_id,
            title="Laptop",
            target_amount=40000,
            current_amount=1200,
        )
    )
    db.add(
        Budget(
            user_id=student_user.user_id,
            category="Food",
            limit_amount=1000,
            period="monthly",
        )
    )
    db.commit()
    _spend(db, student_user, "Swiggy", "800.00")

    response, model = _ask(client, headers)

    assert response.status_code == 200
    prompt = _prompt(model)
    assert OPEN_QUESTION in prompt
    assert "Laptop" in prompt
    # ₹800 of ₹1000 is 80 %: the rule engine says "warning", and the model is told so.
    assert "Food: ₹800.0 of ₹1000.0 [WARNING]" in prompt


def test_the_prompt_only_lists_the_five_latest_live_purchases(
    client, db, student_user, headers
):
    for i in range(7):
        _spend(db, student_user, f"Shop{i}", "10.00", days_ago=i)
    _spend(db, student_user, "Refunded", "10.00", deleted=True)
    _spend(db, student_user, "Allowance", "5000.00", tx_type="credit")

    _, model = _ask(client, headers)
    prompt = _prompt(model)

    for recent in ("Shop0", "Shop1", "Shop2", "Shop3", "Shop4"):
        assert recent in prompt
    for left_out in ("Shop5", "Shop6", "Refunded", "Allowance"):
        assert left_out not in prompt


def test_another_students_data_never_reaches_the_prompt(
    client, db, student_user, headers
):
    other = User(
        full_name="Someone Else",
        email="someone@test.com",
        password_hash=get_password_hash("password123"),
        role="student",
    )
    db.add(other)
    db.commit()
    db.add(Goal(user_id=other.user_id, title="SecretTrip", target_amount=9000))
    db.commit()
    _spend(db, other, "PrivateCafe", "99.00")

    _, model = _ask(client, headers)
    prompt = _prompt(model)

    assert "SecretTrip" not in prompt
    assert "PrivateCafe" not in prompt
    assert "Recent transactions: None recorded yet." in prompt


def test_the_prompt_never_contains_the_students_identity(
    client, db, student_user, headers
):
    _, model = _ask(client, headers)
    sent = _prompt(model) + model.await_args.kwargs["system_prompt"]
    assert student_user.email not in sent
    assert student_user.full_name not in sent


def test_a_coach_reply_is_saved_with_its_question(client, db, student_user, headers):
    response, _ = _ask(client, headers, reply="Try cooking twice a week.")

    body = response.json()
    assert body["role"] == "coach"
    assert body["question"] == OPEN_QUESTION
    row = (
        db.query(ChatHistory).filter(ChatHistory.user_id == student_user.user_id).one()
    )
    assert row.response == "Try cooking twice a week."


# ------------------------------------------------------------ failures
@pytest.mark.parametrize(
    "failure, message",
    [
        (AIEngineError("Ollama did not respond"), "temporarily offline"),
        (
            UngroundedReplyError("invented 12%"),
            "couldn't give an answer I could stand behind",
        ),
    ],
)
def test_a_failed_chat_answer_is_a_503_and_nothing_is_saved(
    client, db, student_user, headers, failure, message
):
    with patch("app.routers.chat.call_llama", new_callable=AsyncMock) as model:
        model.side_effect = failure
        response = client.post(
            "/api/chat/", json={"message": OPEN_QUESTION}, headers=headers
        )

    assert response.status_code == 503
    assert message in response.json()["detail"]
    assert (
        db.query(ChatHistory)
        .filter(ChatHistory.user_id == student_user.user_id)
        .count()
        == 0
    )


def test_the_old_coach_endpoint_still_answers_and_still_fails_honestly(
    client, db, student_user, headers
):
    with patch("app.routers.coach.call_llama", new_callable=AsyncMock) as model:
        model.return_value = "Small steps add up."
        ok = client.post(
            "/api/coach/chat", json={"message": OPEN_QUESTION}, headers=headers
        )
        model.side_effect = AIEngineError("down")
        down = client.post(
            "/api/coach/chat", json={"message": OPEN_QUESTION}, headers=headers
        )

    assert ok.status_code == 200
    assert ok.json()["response"] == "Small steps add up."
    assert down.status_code == 503
    assert "temporarily unavailable" in down.json()["detail"]


def test_negotiator_failure_is_a_503_and_no_recommendation_is_stored(
    client, db, student_user, headers
):
    with patch("app.routers.negotiator.call_llama", new_callable=AsyncMock) as model:
        model.side_effect = AIEngineError("down")
        response = client.post(
            "/api/negotiator/evaluate",
            json={"price": 2500, "category": "Electronics", "description": "Earbuds"},
            headers=headers,
        )

    assert response.status_code == 503
    assert (
        db.query(AIRecommendation)
        .filter(AIRecommendation.user_id == student_user.user_id)
        .count()
        == 0
    )


def test_negotiator_judges_the_budget_with_the_purchase_included(
    client, db, student_user, headers
):
    # ₹600 of ₹1000 spent is "safe"; the ₹200 purchase takes it to 80 %: "warning".
    db.add(
        Budget(
            user_id=student_user.user_id,
            category="Food",
            limit_amount=1000,
            period="monthly",
        )
    )
    db.commit()
    _spend(db, student_user, "Canteen", "600.00")

    with patch("app.routers.negotiator.call_llama", new_callable=AsyncMock) as model:
        model.return_value = "Maybe wait until next week."
        response = client.post(
            "/api/negotiator/evaluate",
            json={"price": 200, "category": "food", "description": "Pizza night"},
            headers=headers,
        )

    assert response.status_code == 200
    assert response.json()["budget_status"] == "warning"
    assert "approaching their budget limit" in model.await_args.kwargs["user_prompt"]


def test_goal_forecast_is_a_503_when_the_model_is_down(
    client, db, student_user, headers
):
    goal = Goal(user_id=student_user.user_id, title="Laptop", target_amount=40000)
    db.add(goal)
    db.commit()

    with patch("app.services.ai_engine.call_llama", new_callable=AsyncMock) as model:
        model.side_effect = AIEngineError("down")
        response = client.get(f"/api/goals/{goal.id}/forecast", headers=headers)

    assert response.status_code == 503
    assert (
        db.query(ChatHistory)
        .filter(ChatHistory.user_id == student_user.user_id)
        .count()
        == 0
    )
