"""End-to-end user journeys through the HTTP API.

Each test follows one story from the README the way the app does it: real
sign-up and sign-in (no hand-made tokens), then the same calls the screens make,
in order. Only the language model is replaced, by one that is offline, because
every journey must work without it.
"""

import pathlib

import pytest
from app.services.ai_engine import AIEngineError

SAMPLE_STATEMENT = (
    pathlib.Path(__file__).resolve().parents[2]
    / "docs"
    / "samples"
    / "bank_statement_sample.csv"
)
PASSWORD = "journey-pass-1"


@pytest.fixture(autouse=True)
def model_offline(monkeypatch):
    async def offline(*args, **kwargs):
        raise AIEngineError("offline in tests")

    for where in ("transactions", "chat", "wellness"):
        monkeypatch.setattr(f"app.routers.{where}.call_llama", offline)


def sign_up_and_in(client, email="asha@college.edu"):
    created = client.post(
        "/api/auth/register",
        json={"full_name": "Asha Rao", "email": email, "password": PASSWORD},
    )
    assert created.status_code == 201, created.text
    login = client.post(
        "/api/auth/login/json", json={"email": email, "password": PASSWORD}
    )
    assert login.status_code == 200, login.text
    tokens = login.json()
    return {"Authorization": f"Bearer {tokens['access_token']}"}, tokens


def test_new_student_saves_spare_change_and_can_take_it_back(client):
    headers, tokens = sign_up_and_in(client)

    # Onboarding: not done yet, then finished by creating the first goal.
    assert tokens["has_completed_onboarding"] is False
    goal = client.post(
        "/api/goals/",
        json={"title": "New laptop", "target_amount": 50000},
        headers=headers,
    ).json()
    assert (
        client.patch("/api/users/me/onboarding-complete", headers=headers).status_code
        == 200
    )
    assert (
        client.get("/api/auth/me", headers=headers).json()["has_completed_onboarding"]
        is True
    )

    # Log a purchase: ₹127.60 rounds up to ₹128, the ₹0.40 goes to the goal at once.
    purchase = client.post(
        "/api/transactions/",
        json={"amount": 127.60, "category": "Food", "merchant": "Campus Coffee"},
        headers=headers,
    ).json()
    assert purchase["roundup_applied"] is True
    assert float(purchase["roundup_details"]["roundup_amount"]) == 0.40
    assert purchase["roundup_details"]["explanation_source"] == "template"

    # The AI wording is fetched afterwards; with the model offline the plain
    # sentence comes back instead of an error.
    explanation = client.post(
        f"/api/transactions/{purchase['transaction']['id']}/explanation",
        headers=headers,
    )
    assert explanation.status_code == 200
    assert explanation.json()["explanation_source"] == "template"

    # The coach answers the most common question from the data, model or not.
    chat = client.post(
        "/api/chat/", json={"message": "How much have I saved so far?"}, headers=headers
    ).json()
    assert chat["role"] == "calculated"
    assert "₹0.40" in chat["response"]

    # The wellness score never waits for the model either.
    score = client.post(
        "/api/wellness/score", json={"timeframe_days": 30}, headers=headers
    )
    assert score.status_code == 200
    assert score.json()["summary_source"] == "factual"

    # Emergency withdrawal of everything saved.
    withdrawal = client.post(
        f"/api/goals/{goal['id']}/withdraw",
        json={"amount": 0.40, "reason": "Medical"},
        headers=headers,
    )
    assert withdrawal.status_code == 200
    assert (
        float(
            client.get(f"/api/goals/{goal['id']}", headers=headers).json()[
                "current_amount"
            ]
        )
        == 0
    )
    kinds = {
        n["type"] for n in client.get("/api/notifications/", headers=headers).json()
    }
    assert "withdrawal" in kinds

    # Signing out ends the session: the same access token stops working.
    assert client.post("/api/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/goals/", headers=headers).status_code == 401


def test_round_ups_move_to_the_next_goal_once_the_first_is_reached(client):
    headers, _ = sign_up_and_in(client)
    first = client.post(
        "/api/goals/",
        json={"title": "Headphones", "target_amount": 100},
        headers=headers,
    ).json()
    second = client.post(
        "/api/goals/", json={"title": "Trip", "target_amount": 5000}, headers=headers
    ).json()

    # Fill the first goal with a deposit of exactly its target.
    client.post(
        "/api/savings/manual",
        json={"amount": 100, "source": "manual", "goal_id": first["id"]},
        headers=headers,
    )
    goals = {g["id"]: g for g in client.get("/api/goals/", headers=headers).json()}
    assert goals[first["id"]]["status"] == "completed"
    assert "goal_completed" in {
        n["type"] for n in client.get("/api/notifications/", headers=headers).json()
    }

    # The next purchase rounds up into the second goal, not the finished one.
    client.post(
        "/api/transactions/",
        json={"amount": 99.10, "category": "Food", "merchant": "Canteen"},
        headers=headers,
    )
    goals = {g["id"]: g for g in client.get("/api/goals/", headers=headers).json()}
    assert float(goals[first["id"]]["current_amount"]) == 100
    assert float(goals[second["id"]]["current_amount"]) == pytest.approx(0.90)


def test_importing_a_statement_explains_spending_and_sets_up_budgets(client):
    headers, _ = sign_up_and_in(client)
    client.post(
        "/api/goals/", json={"title": "Laptop", "target_amount": 40000}, headers=headers
    )

    upload = client.post(
        "/api/transactions/upload",
        files={"file": ("statement.csv", SAMPLE_STATEMENT.read_bytes(), "text/csv")},
        headers=headers,
    ).json()
    assert upload["imported_count"] > 0
    assert upload["roundups_triggered"] == 0  # history is never rounded up

    analysis = client.get("/api/analysis/spending", headers=headers).json()
    assert analysis["has_data"] is True
    assert analysis["top_categories"]

    # "Create budgets from my typical month" posts each suggested limit.
    for category in analysis["top_categories"]:
        created = client.post(
            "/api/budgets/",
            json={
                "category": category["category"],
                "limit_amount": category["suggested_budget"],
            },
            headers=headers,
        )
        assert created.status_code == 201, created.text
    status = client.get("/api/budgets/status", headers=headers).json()
    assert {b["category"] for b in status["budgets"]} == {
        c["category"] for c in analysis["top_categories"]
    }

    # Importing the same file again adds nothing, and nothing was ever saved.
    again = client.post(
        "/api/transactions/upload",
        files={"file": ("statement.csv", SAMPLE_STATEMENT.read_bytes(), "text/csv")},
        headers=headers,
    ).json()
    assert again["imported_count"] == 0
    assert again["duplicates_skipped"] == upload["imported_count"]
    assert client.get("/api/savings/", headers=headers).json() == []


def test_a_stolen_refresh_token_is_useless_after_the_owner_refreshes(client):
    _, tokens = sign_up_and_in(client)

    # The app silently refreshes when the access token expires.
    renewed = client.post(
        "/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert renewed.status_code == 200
    new_headers = {"Authorization": f"Bearer {renewed.json()['access_token']}"}
    assert client.get("/api/goals/", headers=new_headers).status_code == 200

    # A copy of the old refresh token is replayed: refused, and the whole
    # session is closed, so the owner's current tokens stop working too.
    replay = client.post(
        "/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert replay.status_code == 401
    assert client.get("/api/goals/", headers=new_headers).status_code == 401
    assert (
        client.post(
            "/api/auth/refresh", json={"refresh_token": renewed.json()["refresh_token"]}
        ).status_code
        == 401
    )
