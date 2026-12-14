"""Thin route handler for portfolio summary metrics."""
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.core.auth import AuthenticatedUser, get_current_user

from backend.app.db.session import get_db
from backend.app.schemas.summary import DashboardSummaryResponse
from backend.app.services.summary_service import build_dashboard_summary

router = APIRouter(tags=["Summary"])


@router.get("/summary", response_model=DashboardSummaryResponse)
@router.get("/dashboard/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    horizon: Literal["90d"] = Query("90d", description="Supported forecast horizon"),
    segment: str = Query("all", description="Optional source-provided segment filter"),
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Return latest portfolio KPIs, segment breakdowns, insights, and model metadata."""
    _ = horizon
    return build_dashboard_summary(db, segment=segment, user_id=current_user.user_id)
