"""A student's own round-up step: the rule, the setting endpoints, and its effect.

Without a setting the smart two-tier rule applies (₹127.60 → ₹128, ₹145 → ₹150).
With a step N every purchase rounds up to the next multiple of N, and an amount
that already is a multiple saves nothing.
"""

import datetime
from decimal import Decimal

import hypothesis.strategies as st
import pytest
from app.models.models import Savings, User
from app.services.rule_engine import (
    MAX_ROUNDUP_STEP,
    calculate_roundup,
    describe_roundup_rule,
)
from app.services.spending_profile import spending_profile
from app.utils.security import get_password_hash
from hypothesis import given


@pytest.fixture
def headers(student_token):
    return {"Authorization": f"Bearer {student_token}"}


def _set_step(client, headers, step):
    return client.put("/api/roundups/setting", json={"step": step}, headers=headers)


def _buy(client, headers, amount):
    return client.post(
        "/api/transactions/",
        json={"amount": amount, "category": "Food", "merchant": "Canteen"},
        headers=headers,
    ).json()


@pytest.fixture
def goal(client, headers):
    return client.post(
        "/api/goals/", json={"title": "Laptop", "target_amount": 50000}, headers=headers
    ).json()


# ------------------------------------------------------------------ the rule
@pytest.mark.parametrize(
    "amount, step, expected",
    [
        ("127.60", 10, "2.40"),
        ("145.00", 10, "5.00"),
        ("499.00", 100, "1.00"),
        ("150.00", 100, "50.00"),
        ("127.60", 1, "0.40"),
        ("0.50", 500, "499.50"),
    ],
)
def test_a_fixed_step_rounds_up_to_its_next_multiple(amount, step, expected):
    assert calculate_roundup(Decimal(amount), step) == Decimal(expected)


@pytest.mark.parametrize(
    "amount, step", [("150.00", 10), ("128.00", 1), ("1000.00", 500)]
)
def test_an_amount_already_on_the_step_saves_nothing(amount, step):
    assert calculate_roundup(Decimal(amount), step) == Decimal("0.00")


def test_without_a_step_the_smart_rule_is_unchanged():
    assert calculate_roundup(Decimal("127.60")) == Decimal("0.40")
    assert calculate_roundup(Decimal("150.00")) == Decimal("10.00")


@pytest.mark.parametrize("step", [0, -5, MAX_ROUNDUP_STEP + 1])
def test_a_step_outside_the_allowed_range_is_refused(step):
    with pytest.raises(ValueError, match="between"):
        calculate_roundup(Decimal("10.00"), step)


@given(
    amount=st.decimals(
        min_value=Decimal("0.01"),
        max_value=Decimal("500000.00"),
        places=2,
        allow_nan=False,
        allow_infinity=False,
    ),
    step=st.integers(min_value=1, max_value=MAX_ROUNDUP_STEP),
)
def test_property_a_fixed_step_lands_exactly_on_a_multiple(amount, step):
    roundup = calculate_roundup(amount, step)
    assert Decimal("0") <= roundup < step
    assert (amount + roundup) % step == 0


@pytest.mark.parametrize(
    "step, words",
    [
        (None, "next ₹10"),
        (1, "next whole rupee"),
        (50, "next multiple of ₹50"),
    ],
)
def test_the_rule_is_described_in_plain_words(step, words):
    assert words in describe_roundup_rule(step)


# -------------------------------------------------------------- the endpoints
def test_a_new_student_has_the_smart_rule(client, headers):
    body = client.get("/api/roundups/setting", headers=headers).json()

    assert body["step"] is None
    assert [Decimal(str(e["roundup"])) for e in body["examples"]] == [
        Decimal("0.40"),
        Decimal("5.00"),
        Decimal("10.00"),
        Decimal("1.00"),
    ]
    assert body["presets"] == [1, 5, 10, 20, 50, 100]
    assert (body["min_step"], body["max_step"]) == (1, 500)


def test_choosing_a_step_is_saved_and_shown_with_its_examples(client, headers):
    saved = _set_step(client, headers, 50)
    assert saved.status_code == 200

    body = client.get("/api/roundups/setting", headers=headers).json()
    assert body["step"] == 50
    assert "₹50" in body["rule"]
    assert [Decimal(str(e["roundup"])) for e in body["examples"]] == [
        Decimal("22.40"),
        Decimal("5.00"),
        Decimal("0.00"),
        Decimal("1.00"),
    ]


def test_null_goes_back_to_the_smart_rule(client, headers):
    _set_step(client, headers, 20)
    assert _set_step(client, headers, None).json()["step"] is None
    assert client.get("/api/roundups/setting", headers=headers).json()["step"] is None


@pytest.mark.parametrize("bad", [0, 501, 10.5, True, "10"])
def test_an_invalid_step_is_refused_and_the_setting_kept(client, headers, bad):
    _set_step(client, headers, 20)

    assert _set_step(client, headers, bad).status_code == 422
    assert client.get("/api/roundups/setting", headers=headers).json()["step"] == 20


def test_previewing_a_step_changes_nothing(client, headers):
    preview = client.get("/api/roundups/setting/preview?step=100", headers=headers)

    assert preview.status_code == 200
    assert preview.json()["step"] == 100
    assert client.get("/api/roundups/setting", headers=headers).json()["step"] is None


@pytest.mark.parametrize("query", ["?step=0", "?step=501", "?step=abc"])
def test_previewing_an_invalid_step_is_refused(client, headers, query):
    response = client.get(f"/api/roundups/setting/preview{query}", headers=headers)
    assert response.status_code == 422


@pytest.mark.parametrize(
    "method, path",
    [
        ("get", "/api/roundups/setting"),
        ("put", "/api/roundups/setting"),
        ("get", "/api/roundups/setting/preview"),
    ],
)
def test_the_setting_needs_a_signed_in_student(client, method, path):
    kwargs = {"json": {"step": 10}} if method == "put" else {}
    assert getattr(client, method)(path, **kwargs).status_code == 401


def test_one_students_setting_does_not_change_anothers(client, db, headers):
    other = User(
        full_name="Other",
        email="other@test.com",
        password_hash=get_password_hash("x" * 10),
    )
    db.add(other)
    db.commit()

    _set_step(client, headers, 100)

    db.refresh(other)
    assert other.roundup_step is None


# ------------------------------------------------------------- its effect
def test_a_purchase_uses_the_students_step(client, headers, goal):
    _set_step(client, headers, 100)

    purchase = _buy(client, headers, 150)

    assert purchase["roundup_applied"] is True
    assert Decimal(str(purchase["roundup_details"]["roundup_amount"])) == Decimal(
        "50.00"
    )
    goal_now = client.get(f"/api/goals/{goal['id']}", headers=headers).json()
    assert Decimal(str(goal_now["current_amount"])) == Decimal("50.00")


def test_a_purchase_already_on_the_step_saves_nothing(client, db, headers, goal):
    _set_step(client, headers, 10)

    purchase = _buy(client, headers, 150)

    assert purchase["roundup_applied"] is False
    assert db.query(Savings).filter(Savings.source == "round_up").count() == 0


def test_changing_the_rule_does_not_rewrite_earlier_round_ups(client, headers, goal):
    _buy(client, headers, 145)  # smart rule: ₹5
    _set_step(client, headers, 100)

    stats = client.get("/api/roundups/stats", headers=headers).json()

    assert Decimal(str(stats["total_saved"])) == Decimal("5.00")


def test_the_spending_estimate_uses_the_chosen_step():
    rows = [
        {
            "date": datetime.datetime(2026, 10, day, 12, 0),
            "amount": Decimal(amount),
            "type": "debit",
            "category": "Food",
            "merchant": "Canteen",
        }
        for day, amount in [(3, "145.00"), (9, "150.00")]
    ]

    smart = spending_profile(rows)["estimated_monthly_roundup"]
    hundred = spending_profile(rows, roundup_step=100)["estimated_monthly_roundup"]

    assert smart == Decimal("15.00")  # ₹5 + ₹10
    assert hundred == Decimal("105.00")  # ₹55 + ₹50


def test_the_analysis_endpoint_passes_the_step_on(client, headers):
    client.post(
        "/api/transactions/",
        json={
            "amount": 150,
            "category": "Food",
            "merchant": "Canteen",
            "apply_roundup": False,
        },
        headers=headers,
    )
    _set_step(client, headers, 100)

    body = client.get("/api/analysis/spending", headers=headers).json()

    assert Decimal(str(body["estimated_monthly_roundup"])) == Decimal("50.00")
