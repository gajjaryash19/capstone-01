"""Model evaluation metrics, diagnostics, and run history service."""
from collections import defaultdict
import json
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.db.models import EvaluationMetric, ModelRun, SYSTEM_OWNER_ID
from backend.app.db.queries import (
    get_shared_workspace_roles,
    resolve_workspace_scope,
    resolve_workspace_with_run,
)
from backend.app.schemas.model_evaluation import (
    MetricComparison,
    ModelEvaluationResponse,
    ModelRunHistoryItem,
    ModelRunHistoryResponse,
    SplitMetric,
)


def get_latest_model_evaluation(
    db: Session,
    *,
    user_id: str = SYSTEM_OWNER_ID,
    dataset_id: Optional[str] = None,
    verified_email: Optional[str] = None,
) -> ModelEvaluationResponse:
    """Return split metrics and MAE/RMSE baseline comparisons for the user's active ModelRun."""
    owner_id, _dataset_id, latest_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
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

    diagnostics: Optional[dict[str, Any]] = None
    if getattr(latest_run, "diagnostics_json", None):
        try:
            parsed_diag = json.loads(latest_run.diagnostics_json)
            if isinstance(parsed_diag, dict):
                diagnostics = parsed_diag
        except json.JSONDecodeError:
            diagnostics = None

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
        seed=getattr(latest_run, "seed", None),
        dataHash=getattr(latest_run, "data_hash", None),
        artifactHash=getattr(latest_run, "artifact_hash", None),
        artifactSizeBytes=getattr(latest_run, "artifact_size_bytes", None),
        splits=dict(splits),
        comparison=comparisons,
        diagnostics=diagnostics,
    )


def list_model_run_history(
    db: Session,
    *,
    user_id: str = SYSTEM_OWNER_ID,
    dataset_id: Optional[str] = None,
    verified_email: Optional[str] = None,
    limit: int = 20,
) -> ModelRunHistoryResponse:
    """Return saved model run history and provenance for comparison."""
    if dataset_id is not None:
        owner_id, resolved_dataset_id = resolve_workspace_scope(
            db,
            user_id,
            dataset_id=dataset_id,
            verified_email=verified_email,
        )
        stmt = (
            select(ModelRun)
            .where(ModelRun.owner_id == owner_id, ModelRun.dataset_id == resolved_dataset_id)
            .order_by(ModelRun.created_at.desc())
            .limit(limit)
        )
    else:
        shared_owner_ids = [
            oid for oid in get_shared_workspace_roles(db, verified_email) if oid != user_id
        ]
        stmt = (
            select(ModelRun)
            .where(ModelRun.owner_id.in_([user_id, *shared_owner_ids, SYSTEM_OWNER_ID]))
            .order_by(ModelRun.created_at.desc())
            .limit(limit)
        )

    runs = list(db.scalars(stmt).all())
    items = [
        ModelRunHistoryItem(
            modelRunId=r.model_run_id,
            datasetId=r.dataset_id,
            modelName=r.model_name,
            version=r.version,
            cutoffDate=r.cutoff_date.isoformat(),
            horizonDays=r.horizon_days,
            currency=r.currency,
            trainingCohortSize=r.training_cohort_size or 0,
            status=r.status,
            seed=getattr(r, "seed", None),
            dataHash=getattr(r, "data_hash", None),
            artifactHash=getattr(r, "artifact_hash", None),
            artifactSizeBytes=getattr(r, "artifact_size_bytes", None),
            createdAt=r.created_at.isoformat(),
        )
        for r in runs
    ]
    return ModelRunHistoryResponse(runs=items)
