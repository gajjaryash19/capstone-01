from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app.db.models import CustomerMetric, EvaluationMetric, ModelRun, Prediction
from backend.app.db.session import get_db
from backend.app.schemas.summary import (
    DashboardSummaryResponse,
    KpiItem,
    ModelSummaryMetadata,
    SegmentHealthItem,
)

router = APIRouter(tags=["Summary"])


@router.get("/summary", response_model=DashboardSummaryResponse)
@router.get("/dashboard/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    horizon: Literal["90d"] = Query("90d", description="Supported forecast horizon"),
    segment: str = Query("all", description="Optional source-provided segment filter"),
    db: Session = Depends(get_db),
):
    latest_run = db.scalars(
        select(ModelRun)
        .where(ModelRun.horizon_days == 90)
        .order_by(ModelRun.cutoff_date.desc(), ModelRun.created_at.desc(), ModelRun.model_run_id.desc())
        .limit(1)
    ).first()

    latest_metric_date = db.scalar(select(func.max(CustomerMetric.snapshot_date)))
    cutoff_date = latest_run.cutoff_date if latest_run else latest_metric_date
    metric_query = select(CustomerMetric)
    if cutoff_date is not None:
        metric_query = metric_query.where(CustomerMetric.snapshot_date == cutoff_date)
    else:
        metric_query = metric_query.where(False)

    segment_filter = segment.strip()
    if segment_filter.lower() != "all":
        metric_query = metric_query.where(
            func.lower(CustomerMetric.segment) == segment_filter.lower()
        )
    metrics = db.scalars(metric_query).all()

    customer_ids = [metric.customer_id for metric in metrics]
    predictions = []
    if latest_run:
        prediction_query = select(Prediction).where(
            Prediction.model_run_id == latest_run.model_run_id
        )
        if segment_filter.lower() != "all":
            prediction_query = prediction_query.where(Prediction.customer_id.in_(customer_ids))
        predictions = db.scalars(prediction_query).all()

    historical_total = (
        sum((metric.historical_revenue for metric in metrics), start=0)
        if metrics
        else None
    )
    predicted_total = (
        sum((prediction.predicted_90d_revenue for prediction in predictions), start=0)
        if predictions
        else None
    )
    average_prediction = (
        predicted_total / len(predictions)
        if predicted_total is not None
        else None
    )
    repeat_rate = (
        100.0 * sum(metric.frequency > 1 for metric in metrics) / len(metrics)
        if metrics
        else None
    )

    segment_groups: dict[str, list[CustomerMetric]] = {}
    for metric in metrics:
        if metric.segment:
            segment_groups.setdefault(metric.segment, []).append(metric)

    segment_health = []
    for segment_name, group in sorted(segment_groups.items()):
        group_revenue = sum((item.historical_revenue for item in group), start=0)
        segment_health.append(
            SegmentHealthItem(
                id=f"segment-{segment_name.lower().replace(' ', '-')}",
                name=segment_name,
                tier=segment_name,
                customerCount=len(group),
                averageSpend=round(float(group_revenue / len(group)), 2),
                retentionRate=None,
                churnRisk=None,
                clvGrowth=None,
                status=None,
            )
        )

    kpis = []
    if metrics:
        historical_value = float(historical_total)
        kpis.append(
            KpiItem(
                id="historical-revenue",
                title="Historical net revenue",
                value=f"GBP {historical_value:,.2f}",
                numericValue=round(historical_value, 2),
                period="through cutoff",
                secondaryContext=f"Observed through {cutoff_date.isoformat()}",
                icon="revenue",
            )
        )
        kpis.append(
            KpiItem(
                id="repeat-purchase-rate",
                title="Repeat purchase rate",
                value=f"{repeat_rate:.1f}%",
                numericValue=round(repeat_rate, 1),
                period="historical",
                secondaryContext="Customers with more than one distinct purchase",
                icon="retention",
            )
        )
        if predictions:
            predicted_value = float(predicted_total)
            kpis.append(
                KpiItem(
                    id="forecast-revenue",
                    title=f"Predicted revenue ({latest_run.horizon_days} days)",
                    value=f"GBP {predicted_value:,.2f}",
                    numericValue=round(predicted_value, 2),
                    period="forecast",
                    secondaryContext=(
                        f"Estimate from {latest_run.model_name} {latest_run.version}; "
                        f"cutoff {latest_run.cutoff_date.isoformat()}"
                    ),
                    icon="forecast",
                )
            )

    evaluation_count = 0
    if latest_run:
        evaluation_count = db.scalar(
            select(func.count(EvaluationMetric.id)).where(
                EvaluationMetric.model_run_id == latest_run.model_run_id
            )
        ) or 0

    model_metadata = None
    if latest_run:
        model_metadata = ModelSummaryMetadata(
            name=latest_run.model_name,
            version=latest_run.version,
            lastRunTimestamp=latest_run.created_at.isoformat(),
            trainingCohortSize=latest_run.training_cohort_size or 0,
            cutoffDate=latest_run.cutoff_date.isoformat(),
            horizonDays=latest_run.horizon_days,
            evaluationStatus="available" if evaluation_count else "not_available",
            policyVersion=latest_run.policy_version,
            policyStatus=latest_run.policy_status,
            currency=latest_run.currency,
        )

    return DashboardSummaryResponse(
        cutoffDate=cutoff_date.isoformat() if cutoff_date else None,
        currency="GBP",
        totalCustomers=len(metrics),
        historicalRevenue=round(float(historical_total), 2) if historical_total is not None else None,
        predictedClvTotal=round(float(predicted_total), 2) if predicted_total is not None else None,
        averageClv=round(float(average_prediction), 2) if average_prediction is not None else None,
        repeatPurchaseRate=round(repeat_rate, 1) if repeat_rate is not None else None,
        highValueCount=None,
        atRiskCount=(
            sum(metric.churn_risk == "high" for metric in metrics)
            if any(metric.churn_risk is not None for metric in metrics)
            else None
        ),
        kpis=kpis,
        trajectory=[],
        tierDistribution=[],
        segmentHealth=segment_health,
        actionableInsights=[],
        modelMetadata=model_metadata,
    )
