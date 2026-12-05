from collections import defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.db.session import get_db
from backend.app.db.models import ModelRun, EvaluationMetric
from backend.app.schemas.model_evaluation import (
    ModelEvaluationResponse,
    SplitMetric,
    MetricComparison,
)

router = APIRouter(tags=["Model Evaluation"])


@router.get("/model-evaluation", response_model=ModelEvaluationResponse)
@router.get("/model/evaluation", response_model=ModelEvaluationResponse)
def get_model_evaluation(db: Session = Depends(get_db)):
    """
    Returns model validation, baseline comparisons, chronological splits, and model limits.
    Separates naive baseline metrics from probabilistic model results.
    """
    latest_run = db.scalars(
        select(ModelRun).order_by(ModelRun.created_at.desc()).limit(1)
    ).first()

    if not latest_run:
        return ModelEvaluationResponse(
            modelRunId="none",
            modelName="BG/NBD + Gamma-Gamma Probabilistic Pipeline",
            version="v1.0-uninitialized",
            cutoffDate="2011-09-01",
            horizonDays=90,
            dataSourceVersion="UCI_Online_Retail_II_v1",
            trainingCohortSize=0,
            status="pending",
            splits={},
            comparison=[],
        )

    metrics = db.scalars(
        select(EvaluationMetric)
        .where(EvaluationMetric.model_run_id == latest_run.model_run_id)
        .order_by(EvaluationMetric.split_name, EvaluationMetric.is_baseline)
    ).all()

    splits_dict: dict[str, list[SplitMetric]] = defaultdict(list)
    baseline_metrics: dict[str, float] = {}
    model_metrics: dict[str, float] = {}

    for m in metrics:
        splits_dict[m.split_name].append(
            SplitMetric(
                metricName=m.metric_name,
                metricValue=float(m.metric_value),
                sampleCount=m.sample_count,
                isBaseline=m.is_baseline,
            )
        )
        if m.split_name == "test":
            metric_key = m.metric_name.rsplit(".", 1)[-1].lower()
            if metric_key not in {"mae", "rmse"}:
                continue
            if m.is_baseline:
                baseline_metrics[metric_key] = float(m.metric_value)
            else:
                model_metrics[metric_key] = float(m.metric_value)

    comparisons: list[MetricComparison] = []
    for metric_name in ("mae", "rmse"):
        model_val = model_metrics.get(metric_name)
        base_val = baseline_metrics.get(metric_name)
        if model_val is None or base_val is None or base_val <= 0:
            continue
        improvement = round(((base_val - model_val) / base_val) * 100, 1)
        comparisons.append(
            MetricComparison(
                metric=metric_name.upper(),
                baseline=base_val,
                model=model_val,
                improvementPct=improvement,
            )
        )

    return ModelEvaluationResponse(
        modelRunId=latest_run.model_run_id,
        modelName=latest_run.model_name,
        version=latest_run.version,
        cutoffDate=latest_run.cutoff_date.isoformat(),
        horizonDays=latest_run.horizon_days,
        dataSourceVersion=latest_run.data_source_version,
        trainingCohortSize=latest_run.training_cohort_size or 0,
        status=latest_run.status,
        splits=dict(splits_dict),
        comparison=comparisons,
    )
