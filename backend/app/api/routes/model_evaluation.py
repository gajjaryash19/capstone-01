"""Thin route handler for model evaluation benchmarks."""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.api.deps import get_tenant_db
from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.schemas.model_evaluation import ModelEvaluationResponse, ModelRunHistoryResponse
from backend.app.services.evaluation_service import get_latest_model_evaluation, list_model_run_history

router = APIRouter(tags=["Model Evaluation"])


@router.get("/model-evaluation", response_model=ModelEvaluationResponse)
@router.get("/model/evaluation", response_model=ModelEvaluationResponse)
def get_model_evaluation(
    datasetId: Optional[str] = Query(None, description="Optional dataset scope override"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Return holdout split metrics and MAE/RMSE baseline comparisons for the latest run."""
    return get_latest_model_evaluation(
        db,
        user_id=current_user.user_id,
        dataset_id=datasetId,
        verified_email=current_user.verified_email,
    )


@router.get("/model/runs", response_model=ModelRunHistoryResponse)
def get_model_runs(
    datasetId: Optional[str] = Query(None, description="Optional dataset scope filter"),
    limit: int = Query(20, ge=1, le=100, description="Max saved model runs to return"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """List saved model training runs with seed, data hash, and artifact provenance."""
    return list_model_run_history(
        db,
        user_id=current_user.user_id,
        dataset_id=datasetId,
        verified_email=current_user.verified_email,
        limit=limit,
    )
