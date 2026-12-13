"""Wellness explanations, edit validation and transaction search.

The wellness score is plain arithmetic; the reasons shown next to it must match
the numbers that produced it. Edits must reject values that would break the
maths (a zero target, a zero budget, a deadline in the past).
"""

import datetime
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest
from app.models.models import Budget, Goal, Savings, Transaction


@pytest.fixture
def headers(student_token):
    return {"Authorization": f"Bearer {student_token}"}


def _tx(
    db,
    user,
    amount,
    category="Food",
    tx_type="debit",
    merchant="Shop",
    description=None,
):
    db.add(
        Transaction(
            user_id=user.user_id,
            amount=Decimal(amount),
            category=category,
            merchant=merchant,
            description=description,
            type=tx_type,
        )
    )
    db.commit()


def _score(client, headers):
    response = client.post(
        "/api/wellness/score", json={"timeframe_days": 30}, headers=headers
    )
    assert response.status_code == 200
    return response.json()


# --------------------------------------------------------- wellness reasons
def test_an_overspent_budget_is_named_in_the_summary(client, db, student_user, headers):
    db.add(
        Budget(
            user_id=student_user.user_id,
            category="Food",
            limit_amount=500,
            period="monthly",
        )
    )
    db.commit()
    _tx(db, student_user, "800.00")

    summary = _score(client, headers)["ai_summary"]

    assert "Exceeded budget limit in 1 category/categories" in summary
    assert summary.startswith("Your financial wellness score is")


def test_the_narration_prompt_names_the_most_overspent_category(
    client, db, student_user, headers
):
    for category, limit, spent in (("Food", 500, "800.00"), ("Travel", 500, "1500.00")):
        db.add(
            Budget(
                user_id=student_user.user_id,
                category=category,
                limit_amount=limit,
                period="monthly",
            )
        )
        db.commit()
        _tx(db, student_user, spent, category=category)
    report = _score(client, headers)

    with patch("app.routers.wellness.call_llama", new_callable=AsyncMock) as model:
        model.return_value = "Ease off travel for a bit."
        client.post(f"/api/wellness/narrate/{report['report_id']}", headers=headers)

    prompt = model.await_args.kwargs["user_prompt"]
    assert "Highest overspend category: Travel" in prompt
    assert "Budget categories exceeded: 2" in prompt


def test_spending_more_than_recorded_income_is_given_as_a_reason(
    client, db, student_user, headers
):
    _tx(db, student_user, "5000.00", category="Income", tx_type="credit")
    _tx(db, student_user, "6000.00")

    summary = _score(client, headers)["ai_summary"]

    assert "Spending is higher than the income you recorded" in summary
    assert "standard benchmarks" not in summary


def test_without_income_the_summary_says_standard_benchmarks_were_used(
    client, db, student_user, headers
):
    _tx(db, student_user, "16000.00")

    summary = _score(client, headers)["ai_summary"]

    assert "High overall spending volume" in summary
    assert "No income was recorded in this period" in summary


def test_no_saving_at_all_is_stated_plainly(client, db, student_user, headers):
    assert (
        "Savings velocity is currently ₹0/month"
        in _score(client, headers)["ai_summary"]
    )


def test_more_saving_never_lowers_the_health_score(client, db, student_user, headers):
    _tx(db, student_user, "3000.00")
    before = _score(client, headers)["health_score"]

    db.add(
        Savings(
            user_id=student_user.user_id, amount=Decimal("2000.00"), source="manual"
        )
    )
    db.commit()
    after = _score(client, headers)["health_score"]

    assert after >= before


# ------------------------------------------------------------- edit rules
@pytest.fixture
def goal(db, student_user):
    goal = Goal(user_id=student_user.user_id, title="Laptop", target_amount=40000)
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal


@pytest.mark.parametrize(
    "change, detail",
    [
        ({"target_amount": 0}, "target_amount must be greater than 0"),
        ({"target_amount": -5}, "target_amount must be greater than 0"),
        (
            {
                "target_date": (
                    datetime.datetime.utcnow() - datetime.timedelta(days=1)
                ).isoformat()
            },
            "target_date must be in the future",
        ),
    ],
)
def test_goal_edits_that_would_break_the_maths_are_refused(
    client, db, goal, headers, change, detail
):
    response = client.put(f"/api/goals/{goal.id}", json=change, headers=headers)

    assert response.status_code == 400
    assert detail in response.json()["detail"]
    db.refresh(goal)
    assert goal.target_amount == Decimal("40000.00")


def test_lowering_the_target_to_what_is_saved_completes_the_goal(
    client, db, goal, headers
):
    goal.current_amount = Decimal("500.00")
    db.commit()

    response = client.put(
        f"/api/goals/{goal.id}", json={"target_amount": 500}, headers=headers
    )

    assert response.status_code == 200
    assert response.json()["status"] == "completed"


@pytest.mark.parametrize("limit", [0, -100])
def test_a_budget_limit_must_be_positive(client, db, student_user, headers, limit):
    created = client.post(
        "/api/budgets/",
        json={"category": "Food", "limit_amount": limit},
        headers=headers,
    )
    assert created.status_code == 400

    budget = Budget(
        user_id=student_user.user_id,
        category="Food",
        limit_amount=1000,
        period="monthly",
    )
    db.add(budget)
    db.commit()
    updated = client.put(
        f"/api/budgets/{budget.id}", json={"limit_amount": limit}, headers=headers
    )
    assert updated.status_code == 400


# ---------------------------------------------------- transaction search
def test_search_matches_merchant_or_description_ignoring_case(
    client, db, student_user, headers
):
    _tx(db, student_user, "250.00", merchant="Swiggy", description="UPI-SWIGGY-5070")
    _tx(db, student_user, "40.00", merchant="Metro", description="Card recharge")

    by_merchant = client.get("/api/transactions/?search=swig", headers=headers).json()
    by_description = client.get(
        "/api/transactions/?search=RECHARGE", headers=headers
    ).json()

    assert [t["merchant"] for t in by_merchant] == ["Swiggy"]
    assert [t["merchant"] for t in by_description] == ["Metro"]


def test_transactions_can_be_filtered_by_date_range(client, db, student_user, headers):
    for days_ago, merchant in ((40, "Old"), (5, "Recent")):
        db.add(
            Transaction(
                user_id=student_user.user_id,
                amount=Decimal("10.00"),
                category="Food",
                merchant=merchant,
                type="debit",
                transaction_date=datetime.datetime.utcnow()
                - datetime.timedelta(days=days_ago),
            )
        )
    db.commit()
    since = (datetime.datetime.utcnow() - datetime.timedelta(days=30)).isoformat()

    rows = client.get(
        "/api/transactions/", params={"start_date": since}, headers=headers
    ).json()

    assert [t["merchant"] for t in rows] == ["Recent"]
