"""Google sign-in: what the callback refuses, and how accounts are matched.

Google itself is replaced: `authorize_access_token` (code exchange + ID-token
validation inside Authlib) and `verify_google_id_token` return canned claims.
What is tested is Penny Pilot's own handling of those claims.
"""

from unittest.mock import AsyncMock, patch

import pytest
from app.models.models import User, UserSession
from fastapi.responses import RedirectResponse

CALLBACK = "/api/auth/google/callback"


def _callback(client, token=None, error=None):
    mock = AsyncMock(side_effect=error) if error else AsyncMock(return_value=token)
    with patch("app.routers.auth.oauth.google.authorize_access_token", new=mock):
        return client.get(CALLBACK)


@pytest.mark.parametrize(
    "token, reason",
    [
        ({}, "Could not retrieve user info"),
        ({"userinfo": {"name": "No Email"}}, "must have an email"),
        (
            {"userinfo": {"email": "unverified@gmail.com", "email_verified": False}},
            "not verified",
        ),
    ],
)
def test_callback_refuses_incomplete_or_unverified_identities(
    client, db, token, reason
):
    response = _callback(client, token)

    assert response.status_code == 400
    assert reason in response.json()["detail"]
    assert db.query(User).count() == 0
    assert db.query(UserSession).count() == 0


def test_callback_fails_cleanly_when_google_rejects_the_code(client, db):
    response = _callback(client, error=RuntimeError("mismatching_state"))

    assert response.status_code == 400
    assert response.json()["detail"].startswith("Google authentication failed")
    assert db.query(UserSession).count() == 0


def test_callback_signs_in_the_existing_account_with_that_email(
    client, db, student_user
):
    response = _callback(
        client, {"userinfo": {"email": "Student_Fixt@Test.com", "email_verified": True}}
    )

    assert response.status_code == 200
    assert db.query(User).count() == 1  # no duplicate account
    session = db.query(UserSession).one()
    assert session.user_id == student_user.user_id


def test_callback_creates_a_student_with_the_google_name(client, db):
    _callback(
        client,
        {
            "userinfo": {
                "email": "New@Gmail.com",
                "given_name": "Asha",
                "family_name": "Rao",
            }
        },
    )
    user = db.query(User).one()
    assert user.email == "new@gmail.com"
    assert user.full_name == "Asha Rao"
    assert user.role == "student"
    assert user.password_hash is None


def test_login_redirects_to_google_with_an_https_callback_in_production(
    client, monkeypatch
):
    from app.config import settings

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    captured = {}

    async def fake_redirect(request, redirect_uri):
        captured["uri"] = str(redirect_uri)
        return RedirectResponse("https://accounts.google.com/o/oauth2/auth")

    with patch("app.routers.auth.oauth.google.authorize_redirect", new=fake_redirect):
        response = client.get("/api/auth/google/login", follow_redirects=False)

    assert response.status_code in (302, 307)
    assert captured["uri"].startswith("https://")
    assert captured["uri"].endswith("/api/auth/google/callback")


def test_id_token_sign_in_links_google_to_an_existing_password_account(
    client, db, student_user
):
    claims = {"email": "student_fixt@test.com", "sub": "google-123", "name": "Student"}
    with patch("app.routers.auth.verify_google_id_token", return_value=claims):
        response = client.post("/api/auth/google", json={"id_token": "x" * 20})

    assert response.status_code == 200
    db.refresh(student_user)
    assert student_user.oauth_provider == "google"
    assert student_user.oauth_id == "google-123"
    # The password still works: linking does not remove it.
    assert student_user.password_hash is not None
