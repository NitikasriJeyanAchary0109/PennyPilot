from datetime import datetime, timedelta
from decimal import Decimal
from typing import List, Optional

from app.database import get_db
from app.middleware.auth_middleware import require_student
from app.models.models import Savings, User
from app.schemas.schemas import (
    RoundupSettingResponse,
    RoundupSettingUpdate,
    SavingsResponse,
)
from app.services.rule_engine import (
    MAX_ROUNDUP_STEP,
    MIN_ROUNDUP_STEP,
    ROUNDUP_STEP_PRESETS,
    describe_roundup_rule,
    roundup_examples,
)
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

router = APIRouter(prefix="/roundups", tags=["Round-Ups"])


@router.get("/", response_model=List[SavingsResponse])
def get_roundup_history(
    current_user: User = Depends(require_student), db: Session = Depends(get_db)
):
    """
    Returns the student's complete automated micro-savings history.
    This reads from the Savings table where source is 'round_up'.
    """
    return (
        db.query(Savings)
        .filter(
            Savings.user_id == current_user.user_id,
            Savings.source == "round_up",
        )
        .order_by(Savings.created_at.desc())
        .all()
    )


@router.get("/stats", response_model=dict)
def get_roundup_stats(
    since_days: Optional[int] = Query(
        None, ge=1, le=3650, description="Only count round-ups from the last N days"
    ),
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Returns total accumulated savings and count of round-up triggers for the student.
    """
    query = db.query(
        func.sum(Savings.amount).label("total_saved"),
        func.count(Savings.id).label("count_transactions"),
    ).filter(
        Savings.user_id == current_user.user_id,
        Savings.source == "round_up",
    )
    if since_days:
        query = query.filter(
            Savings.created_at >= datetime.utcnow() - timedelta(days=since_days)
        )
    stats = query.first()

    total_saved = (
        stats.total_saved if stats.total_saved is not None else Decimal("0.00")
    )
    count_transactions = (
        stats.count_transactions if stats.count_transactions is not None else 0
    )

    return {
        "total_saved": total_saved,
        "roundup_transactions_count": count_transactions,
        "currency": "INR",
    }


# ---------------------------------------------------------------------------
# The student's rounding rule
# ---------------------------------------------------------------------------
def _setting(step: Optional[int]) -> dict:
    return {
        "step": step,
        "rule": describe_roundup_rule(step),
        "examples": roundup_examples(step),
        "presets": list(ROUNDUP_STEP_PRESETS),
        "min_step": MIN_ROUNDUP_STEP,
        "max_step": MAX_ROUNDUP_STEP,
    }


@router.get("/setting", response_model=RoundupSettingResponse)
def get_roundup_setting(current_user: User = Depends(require_student)):
    """The student's rounding rule, with what it saves on typical purchases."""
    return _setting(current_user.roundup_step)


@router.get("/setting/preview", response_model=RoundupSettingResponse)
def preview_roundup_setting(
    step: Optional[int] = Query(
        None,
        ge=MIN_ROUNDUP_STEP,
        le=MAX_ROUNDUP_STEP,
        description="Step to preview; omit for the smart rule",
    ),
    current_user: User = Depends(require_student),
):
    """What a rule would save, without changing anything."""
    return _setting(step)


@router.put("/setting", response_model=RoundupSettingResponse)
def update_roundup_setting(
    body: RoundupSettingUpdate,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """
    Change the rounding rule. It applies to purchases logged from now on;
    round-ups already saved are not recalculated.
    """
    current_user.roundup_step = body.step
    db.commit()
    return _setting(current_user.roundup_step)
