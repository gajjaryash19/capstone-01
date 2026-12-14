"""Portfolio summary aggregation service."""
from datetime import date
from decimal import Decimal
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app.db.models import CustomerMetric, EvaluationMetric, ModelRun, Prediction, SYSTEM_OWNER_ID
from backend.app.db.queries import get_latest_model_run, resolve_workspace_scope
from backend.app.schemas.summary import (
    DashboardSummaryResponse,
    KpiItem,
    ModelSummaryMetadata,
    SegmentHealthItem,
    TierDistributionItem,
)
from backend.app.services.insights import generate_actionable_insights
from backend.app.services.segmentation import SEGMENT_ORDER


def _build_segment_breakdowns(
    metrics: list[CustomerMetric],
    pred_by_customer: dict[str, Decimal],
    historical_total: Optional[Decimal],
) -> tuple[list[SegmentHealthItem], list[TierDistributionItem], Optional[int]]:
    segment_groups: dict[str, list[CustomerMetric]] = {}
    for metric in metrics:
        if metric.segment:
            segment_groups.setdefault(metric.segment, []).append(metric)

    order_rank = {name: idx for idx, name in enumerate(SEGMENT_ORDER)}
    ordered_segments = sorted(
        segment_groups.items(),
        key=lambda item: (order_rank.get(item[0], len(SEGMENT_ORDER)), item[0]),
    )

    segment_health: list[SegmentHealthItem] = []
    tier_distribution: list[TierDistributionItem] = []

    for segment_name, group in ordered_segments:
        group_revenue = sum((item.historical_revenue for item in group), start=Decimal("0.00"))
        p_active_vals = [float(item.p_active) for item in group if item.p_active is not None]
        retention_rate = (
            round(100.0 * sum(p_active_vals) / len(p_active_vals), 1)
            if p_active_vals
            else None
        )

        risk_vals = [item.churn_risk for item in group if item.churn_risk is not None]
        seg_churn_risk = None
        seg_status = None
        if risk_vals:
            high_share = sum(r == "high" for r in risk_vals) / len(risk_vals)
            elevated_share = sum(r in {"high", "moderate"} for r in risk_vals) / len(risk_vals)
            if high_share >= 0.5:
                seg_churn_risk = "high"
            elif elevated_share >= 0.4:
                seg_churn_risk = "moderate"
            else:
                seg_churn_risk = "low"

            if retention_rate is not None and retention_rate >= 65.0 and group_revenue > 0:
                seg_status = "expanding"
            elif seg_churn_risk == "high":
                seg_status = "at-risk"
            else:
                seg_status = "stable"

        seg_preds = [
            float(pred_by_customer[item.customer_id])
            for item in group
            if item.customer_id in pred_by_customer
        ]
        avg_clv = round(sum(seg_preds) / len(seg_preds), 2) if seg_preds else None
        customer_share = round(100.0 * len(group) / len(metrics), 1) if metrics else None
        revenue_share = (
            round(float(group_revenue / historical_total * 100), 1)
            if historical_total and historical_total != 0
            else None
        )

        segment_health.append(
            SegmentHealthItem(
                id=f"segment-{segment_name.lower().replace(' ', '-')}",
                name=segment_name,
                tier=segment_name,
                customerCount=len(group),
                averageSpend=round(float(group_revenue / len(group)), 2),
                retentionRate=retention_rate,
                churnRisk=seg_churn_risk,
                clvGrowth=None,
                status=seg_status,
            )
        )
        tier_distribution.append(
            TierDistributionItem(
                tier=segment_name,
                label=segment_name,
                customerShare=customer_share,
                revenueShare=revenue_share,
                customerCount=len(group),
                totalRevenue=round(float(group_revenue), 2),
                avgClv=avg_clv,
            )
        )

    high_value_count = (
        len(segment_groups["Champions"])
        if "Champions" in segment_groups
        else (len(segment_groups["Enterprise"]) if "Enterprise" in segment_groups else None)
    )
    return segment_health, tier_distribution, high_value_count


def _build_kpis(
    *,
    metrics: list[CustomerMetric],
    predictions: list[Prediction],
    historical_total: Optional[Decimal],
    predicted_total: Optional[Decimal],
    repeat_rate: Optional[float],
    cutoff_date: Optional[date],
    latest_run: Optional[ModelRun],
) -> list[KpiItem]:
    if not metrics:
        return []

    historical_value = float(historical_total or 0)
    kpis = [
        KpiItem(
            id="historical-revenue",
            title="Historical net revenue",
            value=f"GBP {historical_value:,.2f}",
            numericValue=round(historical_value, 2),
            period="through cutoff",
            secondaryContext=f"Observed through {cutoff_date.isoformat()}",
            icon="revenue",
        ),
        KpiItem(
            id="repeat-purchase-rate",
            title="Repeat purchase rate",
            value=f"{repeat_rate:.1f}%",
            numericValue=round(repeat_rate, 1) if repeat_rate is not None else None,
            period="historical",
            secondaryContext="Customers with more than one distinct purchase",
            icon="retention",
        ),
    ]
    if predictions and latest_run is not None:
        predicted_value = float(predicted_total or 0)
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
    return kpis


def build_dashboard_summary(
    db: Session,
    *,
    user_id: str = SYSTEM_OWNER_ID,
    segment: str = "all",
) -> DashboardSummaryResponse:
    """Compute portfolio CLV summary metrics, segments, and insights from the user's active workspace."""
    owner_id, dataset_id = resolve_workspace_scope(db, user_id)
    latest_run = get_latest_model_run(
        db,
        owner_id=owner_id,
        dataset_id=dataset_id,
        horizon_days=90,
    )
    latest_metric_date = db.scalar(
        select(func.max(CustomerMetric.snapshot_date)).where(
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
        )
    )
    cutoff_date = latest_run.cutoff_date if latest_run else latest_metric_date

    metric_query = select(CustomerMetric).where(
        CustomerMetric.owner_id == owner_id,
        CustomerMetric.dataset_id == dataset_id,
    )
    if cutoff_date is not None:
        metric_query = metric_query.where(CustomerMetric.snapshot_date == cutoff_date)
    else:
        metric_query = metric_query.where(False)

    segment_filter = segment.strip()
    if segment_filter.lower() != "all":
        metric_query = metric_query.where(
            func.lower(CustomerMetric.segment) == segment_filter.lower()
        )
    metrics = list(db.scalars(metric_query).all())

    customer_ids = [metric.customer_id for metric in metrics]
    predictions: list[Prediction] = []
    if latest_run:
        prediction_query = select(Prediction).where(
            Prediction.owner_id == owner_id,
            Prediction.dataset_id == dataset_id,
            Prediction.model_run_id == latest_run.model_run_id,
        )
        if segment_filter.lower() != "all":
            prediction_query = prediction_query.where(Prediction.customer_id.in_(customer_ids))
        predictions = list(db.scalars(prediction_query).all())

    historical_total = (
        sum((metric.historical_revenue for metric in metrics), start=Decimal("0.00"))
        if metrics
        else None
    )
    predicted_total = (
        sum((prediction.predicted_90d_revenue for prediction in predictions), start=Decimal("0.00"))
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

    pred_by_customer = {
        p.customer_id: p.predicted_90d_revenue
        for p in predictions
        if p.predicted_90d_revenue is not None
    }

    segment_health, tier_distribution, high_value_count = _build_segment_breakdowns(
        metrics,
        pred_by_customer,
        historical_total,
    )

    kpis = _build_kpis(
        metrics=metrics,
        predictions=predictions,
        historical_total=historical_total,
        predicted_total=predicted_total,
        repeat_rate=repeat_rate,
        cutoff_date=cutoff_date,
        latest_run=latest_run,
    )

    evaluation_count = 0
    if latest_run:
        evaluation_count = (
            db.scalar(
                select(func.count(EvaluationMetric.id)).where(
                    EvaluationMetric.owner_id == owner_id,
                    EvaluationMetric.model_run_id == latest_run.model_run_id,
                )
            )
            or 0
        )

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

    currency = latest_run.currency if latest_run else "GBP"
    actionable_insights = generate_actionable_insights(
        metrics,
        predictions,
        currency=currency,
    )

    return DashboardSummaryResponse(
        cutoffDate=cutoff_date.isoformat() if cutoff_date else None,
        currency=currency,
        totalCustomers=len(metrics),
        historicalRevenue=round(float(historical_total), 2) if historical_total is not None else None,
        predictedClvTotal=round(float(predicted_total), 2) if predicted_total is not None else None,
        averageClv=round(float(average_prediction), 2) if average_prediction is not None else None,
        repeatPurchaseRate=round(repeat_rate, 1) if repeat_rate is not None else None,
        highValueCount=high_value_count,
        atRiskCount=(
            sum(metric.churn_risk == "high" for metric in metrics)
            if any(metric.churn_risk is not None for metric in metrics)
            else None
        ),
        kpis=kpis,
        trajectory=[],
        tierDistribution=tier_distribution,
        segmentHealth=segment_health,
        actionableInsights=actionable_insights,
        modelMetadata=model_metadata,
    )
