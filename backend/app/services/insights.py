"""Deterministic rule-based insights engine backed by observed customer metrics and forecasts."""
from dataclasses import dataclass
from decimal import Decimal
from typing import Dict, Iterable, List

from backend.app.db.models import CustomerMetric, Prediction
from backend.app.schemas.summary import ActionableInsightItem


@dataclass(frozen=True)
class InsightCohortAggregates:
    total_customers: int
    total_pred: Decimal
    has_classifications: bool
    at_risk_count: int
    at_risk_hist: Decimal
    at_risk_pred: Decimal
    champ_count: int
    champ_hist: Decimal
    champ_pred: Decimal
    prom_count: int
    prom_hist: Decimal
    prom_pred: Decimal
    neg_count: int
    neg_hist: Decimal
    dormant_count: int
    dormant_pred: Decimal


def _prediction_map(predictions: Iterable[Prediction]) -> Dict[str, Decimal]:
    return {p.customer_id: p.predicted_90d_revenue for p in predictions if p.predicted_90d_revenue is not None}


def generate_actionable_insights_from_aggregates(
    agg: InsightCohortAggregates,
    *,
    currency: str = "GBP",
) -> List[ActionableInsightItem]:
    """Generate rule-based actionable insights from pre-aggregated cohort metrics."""
    if agg.total_customers <= 0 or not agg.has_classifications:
        return []

    total_customers = agg.total_customers
    total_pred = agg.total_pred
    insights: List[ActionableInsightItem] = []

    if agg.at_risk_count > 0:
        share_pct = 100.0 * agg.at_risk_count / total_customers
        insights.append(
            ActionableInsightItem(
                id="INS-RETENTION-AT-RISK",
                type="retention",
                severity="high",
                title=f"{agg.at_risk_count:,} repeat accounts require retention outreach",
                description=(
                    f"{agg.at_risk_count:,} customers ({share_pct:.1f}% of snapshot) have multi-order "
                    f"history totaling {currency} {float(agg.at_risk_hist):,.2f} but show elevated inactivity "
                    f"(>120 days since last purchase)."
                ),
                impactEstimate=f"{currency} {float(agg.at_risk_pred):,.2f} 90d forecast exposure",
                recommendedAction=(
                    "Launch targeted win-back campaigns with time-bound reorder incentives "
                    "prioritized by historical net spend."
                ),
                cohortTarget="At Risk",
            )
        )

    if agg.champ_count > 0:
        pred_share = float(agg.champ_pred / total_pred * 100) if total_pred > 0 else 0.0
        cust_share = 100.0 * agg.champ_count / total_customers
        avg_champ_pred = float(agg.champ_pred / agg.champ_count)
        insights.append(
            ActionableInsightItem(
                id="INS-EXPANSION-CHAMPIONS",
                type="expansion",
                severity="medium",
                title=f"Champions drive {pred_share:.1f}% of projected 90-day revenue",
                description=(
                    f"{agg.champ_count:,} Champion accounts ({cust_share:.1f}% of customers) generated "
                    f"{currency} {float(agg.champ_hist):,.2f} historically and average "
                    f"{currency} {avg_champ_pred:,.2f} in 90-day forecasted revenue."
                ),
                impactEstimate=f"{currency} {float(agg.champ_pred):,.2f} projected 90d revenue",
                recommendedAction=(
                    "Protect high-frequency Champions with VIP support SLAs, early catalog access, "
                    "and volume-tier loyalty rewards."
                ),
                cohortTarget="Champions",
            )
        )

    if agg.prom_count > 0:
        avg_hist = float(agg.prom_hist / agg.prom_count)
        insights.append(
            ActionableInsightItem(
                id="INS-GROWTH-PROMISING",
                type="growth",
                severity="medium",
                title=f"Convert {agg.prom_count:,} recent Promising buyers into Loyal accounts",
                description=(
                    f"{agg.prom_count:,} customers purchased within the last 90 days with an average "
                    f"net spend of {currency} {avg_hist:,.2f}, representing immediate second-order conversion headroom."
                ),
                impactEstimate=f"{currency} {float(agg.prom_pred):,.2f} 90d growth pipeline",
                recommendedAction=(
                    "Enroll recent buyers into a 30-to-60 day cross-sell and repeat-order sequence "
                    "before recency decays past 90 days."
                ),
                cohortTarget="Promising",
            )
        )

    if agg.neg_count > 0:
        neg_share = 100.0 * agg.neg_count / total_customers
        insights.append(
            ActionableInsightItem(
                id="INS-RISK-NEGATIVE-NET",
                type="risk",
                severity="medium",
                title=f"{agg.neg_count:,} accounts hold non-positive net revenue",
                description=(
                    f"{agg.neg_count:,} customers ({neg_share:.1f}% of snapshot) recorded cancellations "
                    f"or returns equal to or exceeding purchases, totaling {currency} {float(agg.neg_hist):,.2f} net."
                ),
                impactEstimate=f"{currency} {abs(float(agg.neg_hist)):,.2f} net credit exposure",
                recommendedAction=(
                    "Suppress discount promotions for negative-net accounts until return drivers "
                    "and order cancellation causes are reviewed."
                ),
                cohortTarget="At Risk",
            )
        )

    if agg.dormant_count > 0:
        dormant_share = 100.0 * agg.dormant_count / total_customers
        avg_dormant_pred = float(agg.dormant_pred / agg.dormant_count)
        insights.append(
            ActionableInsightItem(
                id="INS-EFFICIENCY-DORMANT",
                type="efficiency",
                severity="low",
                title=f"Reallocate acquisition budget away from {agg.dormant_count:,} Dormant accounts",
                description=(
                    f"{agg.dormant_count:,} Dormant customers ({dormant_share:.1f}% of portfolio) have been inactive "
                    f"for >180 days and yield only {currency} {avg_dormant_pred:,.2f} in average 90-day forecast."
                ),
                impactEstimate=f"{dormant_share:.1f}% cohort share ({agg.dormant_count:,} accounts)",
                recommendedAction=(
                    "Restrict high-touch retention spend on Dormant single-order accounts and use "
                    "low-cost automated seasonal check-ins."
                ),
                cohortTarget="Dormant",
            )
        )

    return insights


def generate_actionable_insights(
    metrics: List[CustomerMetric],
    predictions: List[Prediction],
    *,
    currency: str = "GBP",
) -> List[ActionableInsightItem]:
    """
    Generate verified, rule-based insights strictly from scored CustomerMetric rows
    and their associated 90-day revenue predictions.

    Returns an empty list when neither segments nor churn-risk labels are populated.
    """
    if not metrics:
        return []

    has_classifications = any(m.segment is not None or m.churn_risk is not None for m in metrics)
    if not has_classifications:
        return []

    pred_by_customer = _prediction_map(predictions)
    zero = Decimal("0.00")

    at_risk_repeat = [
        m
        for m in metrics
        if m.segment == "At Risk"
        or (m.churn_risk == "high" and m.frequency >= 2 and m.historical_revenue > 0)
    ]
    champions = [m for m in metrics if m.segment == "Champions"]
    promising = [m for m in metrics if m.segment == "Promising"]
    negative_accounts = [m for m in metrics if m.historical_revenue <= 0]
    dormant = [m for m in metrics if m.segment == "Dormant"]

    agg = InsightCohortAggregates(
        total_customers=len(metrics),
        total_pred=sum((pred_by_customer.get(m.customer_id, zero) for m in metrics), start=zero),
        has_classifications=True,
        at_risk_count=len(at_risk_repeat),
        at_risk_hist=sum((m.historical_revenue for m in at_risk_repeat), start=zero),
        at_risk_pred=sum((pred_by_customer.get(m.customer_id, zero) for m in at_risk_repeat), start=zero),
        champ_count=len(champions),
        champ_hist=sum((m.historical_revenue for m in champions), start=zero),
        champ_pred=sum((pred_by_customer.get(m.customer_id, zero) for m in champions), start=zero),
        prom_count=len(promising),
        prom_hist=sum((m.historical_revenue for m in promising), start=zero),
        prom_pred=sum((pred_by_customer.get(m.customer_id, zero) for m in promising), start=zero),
        neg_count=len(negative_accounts),
        neg_hist=sum((m.historical_revenue for m in negative_accounts), start=zero),
        dormant_count=len(dormant),
        dormant_pred=sum((pred_by_customer.get(m.customer_id, zero) for m in dormant), start=zero),
    )
    return generate_actionable_insights_from_aggregates(agg, currency=currency)
