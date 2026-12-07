from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.db.models import EvaluationMetric, ModelRun
from backend.app.db.session import get_db
from backend.app.schemas.model_evaluation import (
    MetricComparison,
    ModelEvaluationResponse,
    SplitMetric,
)

router = APIRouter(tags=["Model Evaluation"])


@router.get("/model-evaluation", response_model=ModelEvaluationResponse)
@router.get("/model/evaluation", response_model=ModelEvaluationResponse)
def get_model_evaluation(db: Session = Depends(get_db)):
    latest_run = db.scalars(
        select(ModelRun)
        .order_by(ModelRun.cutoff_date.desc(), ModelRun.created_at.desc(), ModelRun.model_run_id.desc())
        .limit(1)
    ).first()

    if latest_run is None:
        return ModelEvaluationResponse(
            modelRunId="none",
            trainingCohortSize=0,
            status="not_available",
            splits={},
            comparison=[],
        )

    metrics = db.scalars(
        select(EvaluationMetric)
        .where(EvaluationMetric.model_run_id == latest_run.model_run_id)
        .order_by(
            EvaluationMetric.split_name,
            EvaluationMetric.metric_name,
            EvaluationMetric.is_baseline,
        )
    ).all()

    splits: dict[str, list[SplitMetric]] = defaultdict(list)
    test_metrics: dict[tuple[str, bool], dict[str, float]] = defaultdict(dict)
    for metric in metrics:
        value = float(metric.metric_value)
        splits[metric.split_name].append(
            SplitMetric(
                metricName=metric.metric_name,
                metricValue=value,
                sampleCount=metric.sample_count,
                isBaseline=metric.is_baseline,
            )
        )
        if metric.split_name == "test":
            normalized_name = metric.metric_name.rsplit(".", 1)[-1].lower()
            test_metrics[(normalized_name, metric.is_baseline)][metric.metric_name] = value

    comparisons = []
    for (metric_suffix, is_baseline), baseline_records in sorted(test_metrics.items()):
        if not is_baseline or metric_suffix not in {"mae", "rmse"}:
            continue
        model_records = test_metrics.get((metric_suffix, False), {})
        model_metric_name = next(iter(model_records), None)
        if model_metric_name is None:
            continue
        model_value = model_records[model_metric_name]
        for baseline_name, baseline_value in sorted(baseline_records.items()):
            improvement = (
                round((baseline_value - model_value) / abs(baseline_value) * 100, 1)
                if baseline_value != 0
                else None
            )
            comparisons.append(
                MetricComparison(
                    metric=metric_suffix.upper(),
                    baselineName=baseline_name.rsplit(".", 1)[0],
                    baseline=baseline_value,
                    model=model_value,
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
        policyVersion=latest_run.policy_version,
        policyStatus=latest_run.policy_status,
        currency=latest_run.currency,
        trainingCohortSize=latest_run.training_cohort_size or 0,
        status=latest_run.status,
        splits=dict(splits),
        comparison=comparisons,
    )
