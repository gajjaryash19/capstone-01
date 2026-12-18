"""Thin route handler for model evaluation benchmarks."""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.db.session import get_db
from backend.app.schemas.model_evaluation import ModelEvaluationResponse
from backend.app.services.evaluation_service import get_latest_model_evaluation

router = APIRouter(tags=["Model Evaluation"])


@router.get("/model-evaluation", response_model=ModelEvaluationResponse)
@router.get("/model/evaluation", response_model=ModelEvaluationResponse)
def get_model_evaluation(
    datasetId: Optional[str] = Query(None, description="Optional dataset scope override"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return holdout split metrics and MAE/RMSE baseline comparisons for the latest run."""
    return get_latest_model_evaluation(
        db,
        user_id=current_user.user_id,
        dataset_id=datasetId,
    )
