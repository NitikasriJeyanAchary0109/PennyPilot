from datetime import datetime
from decimal import Decimal

from app.database import get_db
from app.middleware.auth_middleware import require_student
from app.models.models import Goal, User
from app.services.ledger import (
    recent_savings_amounts,
)
from app.services.rule_engine import savings_velocity
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

# Round-up projections average the last few months of actual round-up deposits.
ROUNDUP_LOOKBACK_DAYS = 90

router = APIRouter(prefix="/calculations", tags=["Calculations"])


def _money(value: Decimal) -> str:
    return format(value.quantize(Decimal("0.01")), ".2f")


@router.get("/goal-feasibility/{goal_id}")
def get_goal_feasibility(
    goal_id: int,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    goal = (
        db.query(Goal)
        .filter(
            Goal.id == goal_id,
            Goal.user_id == current_user.user_id,
            Goal.is_deleted == False,
        )
        .first()
    )
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    if not goal.target_date:
        raise HTTPException(status_code=400, detail="Goal target_date is required")

    monthly_savings = savings_velocity(
        recent_savings_amounts(db, current_user.user_id, 30, goal_id=goal.id), 30
    )

    remaining = Decimal(str(goal.target_amount)) - Decimal(str(goal.current_amount))
    if remaining <= Decimal("0"):
        return {
            "goal_id": goal.id,
            "status": "ahead",
            "required_weekly_savings": "0.00",
            "remaining_amount": _money(remaining),
        }

    days_remaining = (goal.target_date.date() - datetime.utcnow().date()).days
    if days_remaining <= 0:
        required_weekly_savings = remaining
    else:
        required_weekly_savings = remaining / Decimal(days_remaining // 7 or 1)

    if monthly_savings > Decimal("0"):
        weekly_rate = monthly_savings / Decimal("4.33")
    else:
        weekly_rate = Decimal("0.00")

    if weekly_rate >= required_weekly_savings:
        status = "ahead"
    elif weekly_rate + Decimal("0.01") >= required_weekly_savings:
        status = "on-track"
    else:
        status = "behind"

    return {
        "goal_id": goal.id,
        "status": status,
        "required_weekly_savings": _money(required_weekly_savings),
        "remaining_amount": _money(remaining),
        "current_weekly_savings_rate": _money(weekly_rate),
    }
