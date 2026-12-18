"""Model evaluation metrics and baseline comparison service."""
from collections import defaultdict
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.db.models import EvaluationMetric, SYSTEM_OWNER_ID
from backend.app.db.queries import resolve_workspace_with_run
from backend.app.schemas.model_evaluation import (
    MetricComparison,
    ModelEvaluationResponse,
    SplitMetric,
)


def get_latest_model_evaluation(
    db: Session,
    *,
    user_id: str = SYSTEM_OWNER_ID,
    dataset_id: Optional[str] = None,
) -> ModelEvaluationResponse:
    """Return split metrics and MAE/RMSE baseline comparisons for the user's active ModelRun."""
    owner_id, _dataset_id, latest_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
    )
    if latest_run is None:
        return ModelEvaluationResponse(
            modelRunId="none",
            trainingCohortSize=0,
            status="not_available",
            splits={},
            comparison=[],
        )

    rows = db.execute(
        select(
            EvaluationMetric.split_name,
            EvaluationMetric.metric_name,
            EvaluationMetric.metric_value,
            EvaluationMetric.sample_count,
            EvaluationMetric.is_baseline,
        )
        .where(
            EvaluationMetric.owner_id == owner_id,
            EvaluationMetric.model_run_id == latest_run.model_run_id,
        )
        .order_by(
            EvaluationMetric.split_name,
            EvaluationMetric.metric_name,
            EvaluationMetric.is_baseline,
        )
    ).all()

    splits: dict[str, list[SplitMetric]] = defaultdict(list)
    test_metrics: dict[tuple[str, bool], dict[str, float]] = defaultdict(dict)

    for split_name, metric_name, metric_value, sample_count, is_baseline in rows:
        value = float(metric_value)
        splits[split_name].append(
            SplitMetric(
                metricName=metric_name,
                metricValue=value,
                sampleCount=sample_count,
                isBaseline=is_baseline,
            )
        )
        if split_name == "test":
            normalized_name = metric_name.rsplit(".", 1)[-1].lower()
            test_metrics[(normalized_name, is_baseline)][metric_name] = value

    comparisons: list[MetricComparison] = []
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
