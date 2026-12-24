"""Portfolio summary aggregation service."""
from datetime import date
from decimal import Decimal
import json
from typing import Any, Optional

from sqlalchemy import and_, case, exists, func, literal, or_, select
from sqlalchemy.orm import Session

from backend.app.core.cache import summary_cache
from backend.app.core.config import settings
from backend.app.db.models import CustomerMetric, EvaluationMetric, ModelRun, Prediction, SYSTEM_OWNER_ID
from backend.app.db.queries import resolve_workspace_with_run
from backend.app.schemas.summary import (
    DashboardSummaryResponse,
    KpiItem,
    ModelSummaryMetadata,
    SegmentHealthItem,
    TierDistributionItem,
)
from backend.app.services.insights import (
    InsightCohortAggregates,
    generate_actionable_insights_from_aggregates,
)
from backend.app.services.segmentation import SEGMENT_ORDER


def _to_decimal(value: Any) -> Decimal:
    if value is None:
        return Decimal("0.00")
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def _build_segment_breakdowns_from_rows(
    segment_rows: list[Any],
    total_customers: int,
    historical_total: Optional[Decimal],
) -> tuple[list[SegmentHealthItem], list[TierDistributionItem], Optional[int]]:
    order_rank = {name: idx for idx, name in enumerate(SEGMENT_ORDER)}
    named_rows = [row for row in segment_rows if row.segment_name]
    ordered_rows = sorted(
        named_rows,
        key=lambda row: (order_rank.get(row.segment_name, len(SEGMENT_ORDER)), row.segment_name),
    )

    segment_health: list[SegmentHealthItem] = []
    tier_distribution: list[TierDistributionItem] = []
    counts_by_segment: dict[str, int] = {}

    for row in ordered_rows:
        segment_name = row.segment_name
        group_count = int(row.cust_count or 0)
        if group_count <= 0:
            continue
        counts_by_segment[segment_name] = group_count

        group_revenue = _to_decimal(row.hist_rev_sum)
        p_active_count = int(row.p_active_count or 0)
        retention_rate = (
            round(100.0 * float(row.p_active_sum or 0.0) / p_active_count, 1)
            if p_active_count > 0
            else None
        )

        risk_count = int(row.risk_count or 0)
        seg_churn_risk = None
        seg_status = None
        if risk_count > 0:
            high_cnt = int(row.high_risk_count or 0)
            mod_cnt = int(row.mod_risk_count or 0)
            high_share = high_cnt / risk_count
            elevated_share = (high_cnt + mod_cnt) / risk_count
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

        pred_count = int(row.pred_count or 0)
        avg_clv = round(float(row.pred_sum or 0.0) / pred_count, 2) if pred_count > 0 else None
        customer_share = round(100.0 * group_count / total_customers, 1) if total_customers else None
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
                customerCount=group_count,
                averageSpend=round(float(group_revenue / group_count), 2),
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
                customerCount=group_count,
                totalRevenue=round(float(group_revenue), 2),
                avgClv=avg_clv,
            )
        )

    high_value_count = (
        counts_by_segment["Champions"]
        if "Champions" in counts_by_segment
        else counts_by_segment.get("Enterprise")
    )
    return segment_health, tier_distribution, high_value_count


def _build_kpis(
    *,
    total_customers: int,
    has_predictions: bool,
    historical_total: Optional[Decimal],
    predicted_total: Optional[Decimal],
    repeat_rate: Optional[float],
    cutoff_date: Optional[date],
    latest_run: Optional[ModelRun],
    currency: str = "GBP",
) -> list[KpiItem]:
    if total_customers <= 0 or cutoff_date is None:
        return []

    historical_value = float(historical_total or 0)
    kpis = [
        KpiItem(
            id="historical-revenue",
            title="Historical net revenue",
            value=f"{currency} {historical_value:,.2f}",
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
    if has_predictions and latest_run is not None:
        predicted_value = float(predicted_total or 0)
        kpis.append(
            KpiItem(
                id="forecast-revenue",
                title=f"Predicted revenue ({latest_run.horizon_days} days)",
                value=f"{currency} {predicted_value:,.2f}",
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
    dataset_id: Optional[str] = None,
    verified_email: Optional[str] = None,
    segment: str = "all",
) -> DashboardSummaryResponse:
    """Compute portfolio CLV summary metrics, segments, and insights from the user's active workspace."""
    owner_id, dataset_id, latest_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
        horizon_days=None,
    )
    segment_filter = segment.strip()
    cache_key = (
        owner_id,
        dataset_id,
        segment_filter.lower(),
        latest_run.model_run_id if latest_run is not None else "none",
        latest_run.currency if latest_run is not None else "GBP",
        latest_run.horizon_days if latest_run is not None else 90,
        id(db.get_bind()),
    )
    cached = summary_cache.get(cache_key, ttl_seconds=settings.summary_cache_ttl_seconds)
    if cached is not None:
        return cached

    if latest_run is not None:
        cutoff_date = latest_run.cutoff_date
    else:
        cutoff_date = db.scalar(
            select(func.max(CustomerMetric.snapshot_date)).where(
                CustomerMetric.owner_id == owner_id,
                CustomerMetric.dataset_id == dataset_id,
            )
        )

    is_filtered_segment = segment_filter.lower() != "all"

    segment_rows: list[Any] = []
    if cutoff_date is not None:
        metric_filters = [
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
            CustomerMetric.snapshot_date == cutoff_date,
        ]
        if is_filtered_segment:
            metric_filters.append(func.lower(CustomerMetric.segment) == segment_filter.lower())

        pred_col = Prediction.predicted_90d_revenue if latest_run is not None else literal(None)
        rollup_stmt = select(
            CustomerMetric.segment.label("segment_name"),
            func.count(CustomerMetric.id).label("cust_count"),
            func.coalesce(func.sum(CustomerMetric.historical_revenue), 0).label("hist_rev_sum"),
            func.sum(case((CustomerMetric.frequency > 1, 1), else_=0)).label("repeat_count"),
            func.sum(CustomerMetric.p_active).label("p_active_sum"),
            func.count(CustomerMetric.p_active).label("p_active_count"),
            func.count(CustomerMetric.churn_risk).label("risk_count"),
            func.sum(case((CustomerMetric.churn_risk == "high", 1), else_=0)).label("high_risk_count"),
            func.sum(case((CustomerMetric.churn_risk == "moderate", 1), else_=0)).label("mod_risk_count"),
            func.sum(pred_col).label("pred_sum"),
            func.count(pred_col).label("pred_count"),
        )
        if latest_run is not None:
            rollup_stmt = rollup_stmt.outerjoin(
                Prediction,
                and_(
                    Prediction.owner_id == owner_id,
                    Prediction.dataset_id == dataset_id,
                    Prediction.customer_id == CustomerMetric.customer_id,
                    Prediction.model_run_id == latest_run.model_run_id,
                ),
            )
        rollup_stmt = rollup_stmt.where(*metric_filters).group_by(CustomerMetric.segment)
        segment_rows = list(db.execute(rollup_stmt).all())

    total_customers = sum(int(row.cust_count or 0) for row in segment_rows)
    historical_total = (
        sum((_to_decimal(row.hist_rev_sum) for row in segment_rows), start=Decimal("0.00"))
        if total_customers > 0
        else None
    )
    repeat_total = sum(int(row.repeat_count or 0) for row in segment_rows)
    repeat_rate = (100.0 * repeat_total / total_customers) if total_customers > 0 else None
    risk_total = sum(int(row.risk_count or 0) for row in segment_rows)
    at_risk_count = (
        sum(int(row.high_risk_count or 0) for row in segment_rows)
        if risk_total > 0
        else None
    )
    has_classifications = any(
        row.segment_name is not None or int(row.risk_count or 0) > 0 for row in segment_rows
    )

    segment_health, tier_distribution, high_value_count = _build_segment_breakdowns_from_rows(
        segment_rows,
        total_customers,
        historical_total,
    )

    predicted_total: Optional[Decimal] = None
    prediction_count = 0
    has_evaluation = False
    insight_agg: Optional[InsightCohortAggregates] = None

    if latest_run is not None or (cutoff_date is not None and has_classifications):
        eval_exists_expr = (
            exists(
                select(1).where(
                    EvaluationMetric.owner_id == owner_id,
                    EvaluationMetric.model_run_id == latest_run.model_run_id,
                )
            )
            if latest_run is not None
            else literal(False)
        )

        # For unfiltered portfolio views, Prediction sums come directly from the Prediction table
        # so partial/unmatched fixtures preserve exact prior totals without loading rows.
        pred_agg_cnt_expr = (
            select(func.count(Prediction.id))
            .where(
                Prediction.owner_id == owner_id,
                Prediction.dataset_id == dataset_id,
                Prediction.model_run_id == latest_run.model_run_id,
            )
            .scalar_subquery()
            if (latest_run is not None and not is_filtered_segment)
            else literal(0)
        )
        pred_agg_sum_expr = (
            select(func.coalesce(func.sum(Prediction.predicted_90d_revenue), 0))
            .where(
                Prediction.owner_id == owner_id,
                Prediction.dataset_id == dataset_id,
                Prediction.model_run_id == latest_run.model_run_id,
            )
            .scalar_subquery()
            if (latest_run is not None and not is_filtered_segment)
            else literal(0)
        )

        if cutoff_date is not None and has_classifications:
            metric_filters = [
                CustomerMetric.owner_id == owner_id,
                CustomerMetric.dataset_id == dataset_id,
                CustomerMetric.snapshot_date == cutoff_date,
            ]
            if is_filtered_segment:
                metric_filters.append(func.lower(CustomerMetric.segment) == segment_filter.lower())

            pred_expr = (
                func.coalesce(Prediction.predicted_90d_revenue, 0)
                if latest_run is not None
                else literal(0)
            )
            at_risk_cond = or_(
                CustomerMetric.segment == "At Risk",
                and_(
                    CustomerMetric.churn_risk == "high",
                    CustomerMetric.frequency >= 2,
                    CustomerMetric.historical_revenue > 0,
                ),
            )
            champ_cond = CustomerMetric.segment == "Champions"
            prom_cond = CustomerMetric.segment == "Promising"
            neg_cond = CustomerMetric.historical_revenue <= 0
            dormant_cond = CustomerMetric.segment == "Dormant"

            agg_stmt = select(
                eval_exists_expr.label("has_eval"),
                pred_agg_cnt_expr.label("all_pred_cnt"),
                pred_agg_sum_expr.label("all_pred_sum"),
                func.coalesce(func.sum(pred_expr), 0).label("snapshot_pred_sum"),
                func.sum(case((at_risk_cond, 1), else_=0)).label("at_risk_cnt"),
                func.coalesce(func.sum(case((at_risk_cond, CustomerMetric.historical_revenue), else_=0)), 0).label("at_risk_hist"),
                func.coalesce(func.sum(case((at_risk_cond, pred_expr), else_=0)), 0).label("at_risk_pred"),
                func.sum(case((champ_cond, 1), else_=0)).label("champ_cnt"),
                func.coalesce(func.sum(case((champ_cond, CustomerMetric.historical_revenue), else_=0)), 0).label("champ_hist"),
                func.coalesce(func.sum(case((champ_cond, pred_expr), else_=0)), 0).label("champ_pred"),
                func.sum(case((prom_cond, 1), else_=0)).label("prom_cnt"),
                func.coalesce(func.sum(case((prom_cond, CustomerMetric.historical_revenue), else_=0)), 0).label("prom_hist"),
                func.coalesce(func.sum(case((prom_cond, pred_expr), else_=0)), 0).label("prom_pred"),
                func.sum(case((neg_cond, 1), else_=0)).label("neg_cnt"),
                func.coalesce(func.sum(case((neg_cond, CustomerMetric.historical_revenue), else_=0)), 0).label("neg_hist"),
                func.sum(case((dormant_cond, 1), else_=0)).label("dormant_cnt"),
                func.coalesce(func.sum(case((dormant_cond, pred_expr), else_=0)), 0).label("dormant_pred"),
            )
            if latest_run is not None:
                agg_stmt = agg_stmt.outerjoin(
                    Prediction,
                    and_(
                        Prediction.owner_id == owner_id,
                        Prediction.dataset_id == dataset_id,
                        Prediction.customer_id == CustomerMetric.customer_id,
                        Prediction.model_run_id == latest_run.model_run_id,
                    ),
                )
            agg_row = db.execute(agg_stmt.where(*metric_filters)).one()

            has_evaluation = bool(agg_row.has_eval)
            insight_agg = InsightCohortAggregates(
                total_customers=total_customers,
                total_pred=_to_decimal(agg_row.snapshot_pred_sum),
                has_classifications=True,
                at_risk_count=int(agg_row.at_risk_cnt or 0),
                at_risk_hist=_to_decimal(agg_row.at_risk_hist),
                at_risk_pred=_to_decimal(agg_row.at_risk_pred),
                champ_count=int(agg_row.champ_cnt or 0),
                champ_hist=_to_decimal(agg_row.champ_hist),
                champ_pred=_to_decimal(agg_row.champ_pred),
                prom_count=int(agg_row.prom_cnt or 0),
                prom_hist=_to_decimal(agg_row.prom_hist),
                prom_pred=_to_decimal(agg_row.prom_pred),
                neg_count=int(agg_row.neg_cnt or 0),
                neg_hist=_to_decimal(agg_row.neg_hist),
                dormant_count=int(agg_row.dormant_cnt or 0),
                dormant_pred=_to_decimal(agg_row.dormant_pred),
            )
            if latest_run is not None:
                if not is_filtered_segment:
                    prediction_count = int(agg_row.all_pred_cnt or 0)
                    predicted_total = _to_decimal(agg_row.all_pred_sum) if prediction_count > 0 else None
                else:
                    prediction_count = sum(int(row.pred_count or 0) for row in segment_rows)
                    predicted_total = (
                        sum((_to_decimal(row.pred_sum) for row in segment_rows), start=Decimal("0.00"))
                        if prediction_count > 0
                        else None
                    )
        elif latest_run is not None:
            scalar_row = db.execute(
                select(
                    eval_exists_expr.label("has_eval"),
                    pred_agg_cnt_expr.label("all_pred_cnt"),
                    pred_agg_sum_expr.label("all_pred_sum"),
                )
            ).one()
            has_evaluation = bool(scalar_row.has_eval)
            if not is_filtered_segment:
                prediction_count = int(scalar_row.all_pred_cnt or 0)
                predicted_total = _to_decimal(scalar_row.all_pred_sum) if prediction_count > 0 else None
            else:
                prediction_count = sum(int(row.pred_count or 0) for row in segment_rows)
                predicted_total = (
                    sum((_to_decimal(row.pred_sum) for row in segment_rows), start=Decimal("0.00"))
                    if prediction_count > 0
                    else None
                )

    average_prediction = (
        predicted_total / prediction_count
        if predicted_total is not None and prediction_count > 0
        else None
    )

    currency = latest_run.currency if latest_run else "GBP"
    kpis = _build_kpis(
        total_customers=total_customers,
        has_predictions=prediction_count > 0,
        historical_total=historical_total,
        predicted_total=predicted_total,
        repeat_rate=repeat_rate,
        cutoff_date=cutoff_date,
        latest_run=latest_run,
        currency=currency,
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
            evaluationStatus="available" if has_evaluation else "not_available",
            policyVersion=latest_run.policy_version,
            policyStatus=latest_run.policy_status,
            currency=latest_run.currency,
        )

    actionable_insights = (
        generate_actionable_insights_from_aggregates(insight_agg, currency=currency)
        if insight_agg is not None
        else []
    )

    drift_summary = None
    top_products = None
    if latest_run is not None:
        if getattr(latest_run, "drift_summary", None):
            try:
                drift_summary = json.loads(latest_run.drift_summary)
            except json.JSONDecodeError:
                drift_summary = None
        if latest_run.evaluation_summary:
            try:
                parsed_eval = json.loads(latest_run.evaluation_summary)
                if isinstance(parsed_eval, dict):
                    top_products = parsed_eval.get("top_products")
            except json.JSONDecodeError:
                top_products = None

    response = DashboardSummaryResponse(
        cutoffDate=cutoff_date.isoformat() if cutoff_date else None,
        currency=currency,
        totalCustomers=total_customers,
        historicalRevenue=round(float(historical_total), 2) if historical_total is not None else None,
        predictedClvTotal=round(float(predicted_total), 2) if predicted_total is not None else None,
        averageClv=round(float(average_prediction), 2) if average_prediction is not None else None,
        repeatPurchaseRate=round(repeat_rate, 1) if repeat_rate is not None else None,
        highValueCount=high_value_count,
        atRiskCount=at_risk_count,
        kpis=kpis,
        trajectory=[],
        tierDistribution=tier_distribution,
        segmentHealth=segment_health,
        actionableInsights=actionable_insights,
        modelMetadata=model_metadata,
        driftSummary=drift_summary,
        topProducts=top_products,
    )
    summary_cache.set(cache_key, response, ttl_seconds=settings.summary_cache_ttl_seconds)
    return response
