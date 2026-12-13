"""Regression tests for codebase audit & remediation fixes."""

import datetime
from decimal import Decimal

import pytest
from app.models.models import AuditLog, Budget, Goal, Notification, Savings, Transaction, User
from app.routers.auth import _is_allowed_oauth_redirect
from app.routers.negotiator import _compute_budget_status, _primary_goal
from app.services.csv_parser import parse_transactions_csv
from app.services.ledger import check_budget_alert
from app.services.rule_engine import savings_summary


def _auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_savings_summary_excludes_goal_reallocation(db, student_user):
    now = datetime.datetime.utcnow()
    rows = [
        Savings(
            user_id=student_user.user_id,
            goal_id=None,
            amount=Decimal("500.00"),
            source="manual",
            created_at=now,
        ),
        Savings(
            user_id=student_user.user_id,
            goal_id=1,
            amount=Decimal("200.00"),
            source="round_up",
            created_at=now,
        ),
        Savings(
            user_id=student_user.user_id,
            goal_id=None,
            amount=Decimal("200.00"),
            source="goal_reallocation",
            created_at=now,
        ),
    ]
    summary = savings_summary(rows)
    assert summary["total_saved"] == Decimal("700.00")
    assert summary["saved_this_month"] == Decimal("700.00")
    assert summary["saved_via_manual"] == Decimal("500.00")
    assert summary["saved_via_roundup"] == Decimal("200.00")


def test_delete_savings_blocks_system_sources_and_audits_manual(
    client, db, student_user, student_token
):
    goal = Goal(
        user_id=student_user.user_id,
        title="Laptop",
        target_amount=Decimal("10000.00"),
        current_amount=Decimal("150.00"),
        status="active",
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)

    roundup_row = Savings(
        user_id=student_user.user_id,
        goal_id=goal.id,
        amount=Decimal("50.00"),
        source="round_up",
    )
    manual_row = Savings(
        user_id=student_user.user_id,
        goal_id=goal.id,
        amount=Decimal("100.00"),
        source="manual",
    )
    db.add_all([roundup_row, manual_row])
    db.commit()
    db.refresh(roundup_row)
    db.refresh(manual_row)

    resp_blocked = client.delete(
        f"/api/savings/{roundup_row.id}", headers=_auth_headers(student_token)
    )
    assert resp_blocked.status_code == 409

    resp_ok = client.delete(
        f"/api/savings/{manual_row.id}", headers=_auth_headers(student_token)
    )
    assert resp_ok.status_code == 204

    audit = (
        db.query(AuditLog)
        .filter(
            AuditLog.user_id == student_user.user_id,
            AuditLog.entity_type == "savings",
            AuditLog.entity_id == manual_row.id,
            AuditLog.action == "delete",
        )
        .first()
    )
    assert audit is not None


def test_transaction_update_apply_to_merchant_with_rename_and_audit(
    client, db, student_user, student_token
):
    budget = Budget(
        user_id=student_user.user_id,
        category="Food",
        limit_amount=Decimal("300.00"),
        period="monthly",
        start_date=datetime.datetime.utcnow() - datetime.timedelta(days=1),
    )
    tx1 = Transaction(
        user_id=student_user.user_id,
        amount=Decimal("200.00"),
        category="Other",
        merchant="Cafe Old",
        type="debit",
    )
    tx2 = Transaction(
        user_id=student_user.user_id,
        amount=Decimal("150.00"),
        category="Other",
        merchant="Cafe Old",
        type="debit",
    )
    db.add_all([budget, tx1, tx2])
    db.commit()
    db.refresh(tx1)
    db.refresh(tx2)

    resp = client.put(
        f"/api/transactions/{tx1.id}?apply_to_merchant=true",
        json={"merchant": "Cafe New", "category": "Food"},
        headers=_auth_headers(student_token),
    )
    assert resp.status_code == 200
    db.refresh(tx1)
    db.refresh(tx2)
    assert tx1.merchant == "Cafe New"
    assert tx1.category == "Food"
    assert tx2.category == "Food"

    audit = (
        db.query(AuditLog)
        .filter(
            AuditLog.user_id == student_user.user_id,
            AuditLog.entity_type == "transaction",
            AuditLog.entity_id == tx1.id,
            AuditLog.action == "update",
        )
        .first()
    )
    assert audit is not None

    notif = (
        db.query(Notification)
        .filter(
            Notification.user_id == student_user.user_id,
            Notification.type == "budget_exceeded",
        )
        .first()
    )
    assert notif is not None


def test_csv_parser_infers_blank_category_cell():
    csv_content = (
        "date,amount,description,category,type\n"
        "2026-01-15,120.00,Swiggy Food Order,,debit\n"
    ).encode("utf-8")
    result = parse_transactions_csv(csv_content)
    assert result["failed"] == 0
    assert len(result["imported"]) == 1
    assert result["imported"][0]["category"] != ""


def test_budgets_include_server_computed_status_and_progress(
    client, db, student_user, student_token
):
    now = datetime.datetime.utcnow()
    b_warning = Budget(
        user_id=student_user.user_id,
        category="Food",
        limit_amount=Decimal("1000.00"),
        period="monthly",
        start_date=now - datetime.timedelta(days=1),
    )
    b_weekly = Budget(
        user_id=student_user.user_id,
        category="Food",
        limit_amount=Decimal("500.00"),
        period="weekly",
        start_date=now - datetime.timedelta(days=1),
    )
    tx = Transaction(
        user_id=student_user.user_id,
        amount=Decimal("750.00"),
        category="Food",
        merchant="Mess",
        type="debit",
        transaction_date=now,
    )
    db.add_all([b_warning, b_weekly, tx])
    db.commit()

    resp = client.get("/api/budgets/status", headers=_auth_headers(student_token))
    assert resp.status_code == 200
    data = resp.json()
    by_period = {b["period"]: b for b in data["budgets"]}
    assert by_period["monthly"]["status"] == "warning"
    assert by_period["monthly"]["progress_percentage"] == 75.0
    assert by_period["weekly"]["status"] == "exceeded"
    assert by_period["weekly"]["progress_percentage"] == 100.0

    # Strictest status across weekly/monthly in negotiator
    assert _compute_budget_status(Decimal("10.00"), "Food", student_user.user_id, db) == "exceeded"

    # check_budget_alert notifies on exceeded weekly budget even if monthly is first
    db.query(Notification).delete()
    db.commit()
    check_budget_alert(db, student_user.user_id, "Food")
    notifs = db.query(Notification).filter(Notification.user_id == student_user.user_id).all()
    assert len(notifs) == 1
    assert "weekly" in notifs[0].message


def test_negotiator_primary_goal_matches_oldest_active(db, student_user):
    older = Goal(
        user_id=student_user.user_id,
        title="Older Goal",
        target_amount=Decimal("5000.00"),
        current_amount=Decimal("100.00"),
        status="active",
        created_at=datetime.datetime.utcnow() - datetime.timedelta(days=10),
    )
    newer = Goal(
        user_id=student_user.user_id,
        title="Newer Higher Goal",
        target_amount=Decimal("5000.00"),
        current_amount=Decimal("4000.00"),
        status="active",
        created_at=datetime.datetime.utcnow(),
    )
    db.add_all([newer, older])
    db.commit()

    picked = _primary_goal(student_user.user_id, db)
    assert picked is not None
    assert picked.title == "Older Goal"


def test_goal_feasibility_uses_fractional_weeks(client, db, student_user, student_token):
    target_date = datetime.datetime.utcnow() + datetime.timedelta(days=13)
    goal = Goal(
        user_id=student_user.user_id,
        title="Trip",
        target_amount=Decimal("1000.00"),
        current_amount=Decimal("0.00"),
        target_date=target_date,
        status="active",
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)

    resp = client.get(
        f"/api/calculations/goal-feasibility/{goal.id}",
        headers=_auth_headers(student_token),
    )
    assert resp.status_code == 200
    # 13 days = ~1.857 weeks -> ~538.46, NOT integer floor 1 week = 1000.00
    req_weekly = Decimal(resp.json()["required_weekly_savings"])
    assert req_weekly < Decimal("600.00")


def test_goal_update_preserves_unchanged_date_and_clears_null(
    client, db, student_user, student_token
):
    future_date = datetime.datetime.utcnow() + datetime.timedelta(days=20)
    goal = Goal(
        user_id=student_user.user_id,
        title="Bike",
        target_amount=Decimal("5000.00"),
        target_date=future_date,
        status="active",
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)

    resp_keep = client.put(
        f"/api/goals/{goal.id}",
        json={"title": "Road Bike", "target_date": future_date.isoformat()},
        headers=_auth_headers(student_token),
    )
    assert resp_keep.status_code == 200
    assert resp_keep.json()["title"] == "Road Bike"

    resp_clear = client.put(
        f"/api/goals/{goal.id}",
        json={"target_date": None},
        headers=_auth_headers(student_token),
    )
    assert resp_clear.status_code == 200
    assert resp_clear.json()["target_date"] is None


def test_wellness_cache_respects_timeframe_days(client, db, student_user, student_token):
    resp_30 = client.post(
        "/api/wellness/score",
        json={"timeframe_days": 30},
        headers=_auth_headers(student_token),
    )
    resp_7 = client.post(
        "/api/wellness/score",
        json={"timeframe_days": 7},
        headers=_auth_headers(student_token),
    )
    assert resp_30.status_code == 200
    assert resp_7.status_code == 200
    assert resp_30.json()["contributing_factors"]["timeframe_days"] == 30
    assert resp_7.json()["contributing_factors"]["timeframe_days"] == 7
    assert resp_30.json()["report_id"] != resp_7.json()["report_id"]


def test_auth_me_has_password_and_oauth_redirect_allowlist(client, db, student_user, student_token):
    resp = client.get("/api/auth/me", headers=_auth_headers(student_token))
    assert resp.status_code == 200
    assert resp.json()["has_password"] is True

    oauth_user = User(
        full_name="OAuth Student",
        email="oauth_only@test.com",
        password_hash=None,
        role="student",
        oauth_provider="google",
        oauth_id="sub-123",
    )
    db.add(oauth_user)
    db.commit()
    db.refresh(oauth_user)
    assert oauth_user.has_password is False

    assert _is_allowed_oauth_redirect("pennypilot://oauth") is True
    assert _is_allowed_oauth_redirect("https://evil.example.com/steal") is False
