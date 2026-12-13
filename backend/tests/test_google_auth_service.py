"""Every way a Google ID token can be rejected, and the one way it is accepted."""

import httpx
import pytest
from app.config import settings
from app.services import google_auth
from fastapi import HTTPException

GOOD = {
    "aud": "client-1.apps.googleusercontent.com",
    "email": "kai@example.com",
    "email_verified": "true",
    "sub": "1234567890",
    "name": "Kai Test",
}


class FakeResponse:
    def __init__(self, status_code=200, payload=None):
        self.status_code = status_code
        self._payload = payload if payload is not None else {}

    def json(self):
        return self._payload


@pytest.fixture(autouse=True)
def configured(monkeypatch):
    monkeypatch.setattr(
        settings, "GOOGLE_CLIENT_ID", "client-1.apps.googleusercontent.com"
    )


def respond(monkeypatch, response):
    monkeypatch.setattr(google_auth.httpx, "get", lambda *a, **k: response)


def status_of(token="t" * 20):
    with pytest.raises(HTTPException) as err:
        google_auth.verify_google_id_token(token)
    return err.value.status_code


def test_a_valid_token_returns_its_claims(monkeypatch):
    respond(monkeypatch, FakeResponse(200, GOOD))
    assert google_auth.verify_google_id_token("t" * 20)["email"] == "kai@example.com"


def test_unconfigured_server_answers_503(monkeypatch):
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", " , ")
    assert status_of() == 503


def test_unreachable_google_answers_503(monkeypatch):
    def boom(*a, **k):
        raise httpx.ConnectError("no route")

    monkeypatch.setattr(google_auth.httpx, "get", boom)
    assert status_of() == 503


@pytest.mark.parametrize(
    "response",
    [
        FakeResponse(400, {"error": "invalid_token"}),
        FakeResponse(200, {**GOOD, "aud": "someone-elses-app"}),
        FakeResponse(200, {**GOOD, "email_verified": "false"}),
        FakeResponse(200, {**GOOD, "email": ""}),
        FakeResponse(200, {**GOOD, "sub": ""}),
    ],
    ids=["google-says-no", "wrong-app", "unverified-email", "no-email", "no-subject"],
)
def test_bad_tokens_are_rejected_with_401(monkeypatch, response):
    respond(monkeypatch, response)
    assert status_of() == 401


def test_several_client_ids_are_accepted(monkeypatch):
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "web-id, ios-id")
    respond(monkeypatch, FakeResponse(200, {**GOOD, "aud": "ios-id"}))
    assert google_auth.verify_google_id_token("t" * 20)["sub"] == "1234567890"


# ------------------------------- latest wellness report -------------------------------


def test_latest_wellness_report_404_then_returns_the_newest(
    client, student_user, student_token
):
    headers = {"Authorization": f"Bearer {student_token}"}
    assert client.get("/api/wellness/latest", headers=headers).status_code == 404

    client.post("/api/wellness/score", json={"timeframe_days": 30}, headers=headers)
    latest = client.get("/api/wellness/latest", headers=headers)
    assert latest.status_code == 200
    assert 0 <= latest.json()["health_score"] <= 100
