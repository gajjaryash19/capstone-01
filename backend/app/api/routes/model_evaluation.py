"""Thin route handler for model evaluation benchmarks."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.db.session import get_db
from backend.app.schemas.model_evaluation import ModelEvaluationResponse
from backend.app.services.evaluation_service import get_latest_model_evaluation

router = APIRouter(tags=["Model Evaluation"])


@router.get("/model-evaluation", response_model=ModelEvaluationResponse)
@router.get("/model/evaluation", response_model=ModelEvaluationResponse)
def get_model_evaluation(db: Session = Depends(get_db)):
    """Return holdout split metrics and MAE/RMSE baseline comparisons for the latest run."""
    return get_latest_model_evaluation(db)
