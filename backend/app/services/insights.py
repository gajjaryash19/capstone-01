"""Deterministic rule-based insights engine backed by observed customer metrics and forecasts."""
from decimal import Decimal
from typing import Dict, Iterable, List

from backend.app.db.models import CustomerMetric, Prediction
from backend.app.schemas.summary import ActionableInsightItem


def _prediction_map(predictions: Iterable[Prediction]) -> Dict[str, Decimal]:
    return {p.customer_id: p.predicted_90d_revenue for p in predictions if p.predicted_90d_revenue is not None}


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
    total_customers = len(metrics)
    total_pred = sum(
        (pred_by_customer.get(m.customer_id, Decimal("0.00")) for m in metrics),
        start=Decimal("0.00"),
    )

    insights: List[ActionableInsightItem] = []

    # 1. Retention risk among repeat customers or "At Risk" cohort
    at_risk_repeat = [
        m
        for m in metrics
        if m.segment == "At Risk"
        or (m.churn_risk == "high" and m.frequency >= 2 and m.historical_revenue > 0)
    ]
    if at_risk_repeat:
        at_risk_hist = sum((m.historical_revenue for m in at_risk_repeat), start=Decimal("0.00"))
        at_risk_pred = sum(
            (pred_by_customer.get(m.customer_id, Decimal("0.00")) for m in at_risk_repeat),
            start=Decimal("0.00"),
        )
        share_pct = 100.0 * len(at_risk_repeat) / total_customers
        insights.append(
            ActionableInsightItem(
                id="INS-RETENTION-AT-RISK",
                type="retention",
                severity="high",
                title=f"{len(at_risk_repeat):,} repeat accounts require retention outreach",
                description=(
                    f"{len(at_risk_repeat):,} customers ({share_pct:.1f}% of snapshot) have multi-order "
                    f"history totaling {currency} {float(at_risk_hist):,.2f} but show elevated inactivity "
                    f"(>120 days since last purchase)."
                ),
                impactEstimate=f"{currency} {float(at_risk_pred):,.2f} 90d forecast exposure",
                recommendedAction=(
                    "Launch targeted win-back campaigns with time-bound reorder incentives "
                    "prioritized by historical net spend."
                ),
                cohortTarget="At Risk",
            )
        )

    # 2. Champions concentration & VIP retention
    champions = [m for m in metrics if m.segment == "Champions"]
    if champions:
        champ_pred = sum(
            (pred_by_customer.get(m.customer_id, Decimal("0.00")) for m in champions),
            start=Decimal("0.00"),
        )
        champ_hist = sum((m.historical_revenue for m in champions), start=Decimal("0.00"))
        pred_share = (
            float(champ_pred / total_pred * 100) if total_pred > 0 else 0.0
        )
        cust_share = 100.0 * len(champions) / total_customers
        avg_champ_pred = float(champ_pred / len(champions))
        insights.append(
            ActionableInsightItem(
                id="INS-EXPANSION-CHAMPIONS",
                type="expansion",
                severity="medium",
                title=f"Champions drive {pred_share:.1f}% of projected 90-day revenue",
                description=(
                    f"{len(champions):,} Champion accounts ({cust_share:.1f}% of customers) generated "
                    f"{currency} {float(champ_hist):,.2f} historically and average "
                    f"{currency} {avg_champ_pred:,.2f} in 90-day forecasted revenue."
                ),
                impactEstimate=f"{currency} {float(champ_pred):,.2f} projected 90d revenue",
                recommendedAction=(
                    "Protect high-frequency Champions with VIP support SLAs, early catalog access, "
                    "and volume-tier loyalty rewards."
                ),
                cohortTarget="Champions",
            )
        )

    # 3. Recent Promising buyers ready for habit formation
    promising = [m for m in metrics if m.segment == "Promising"]
    if promising:
        promising_pred = sum(
            (pred_by_customer.get(m.customer_id, Decimal("0.00")) for m in promising),
            start=Decimal("0.00"),
        )
        avg_hist = float(
            sum((m.historical_revenue for m in promising), start=Decimal("0.00")) / len(promising)
        )
        insights.append(
            ActionableInsightItem(
                id="INS-GROWTH-PROMISING",
                type="growth",
                severity="medium",
                title=f"Convert {len(promising):,} recent Promising buyers into Loyal accounts",
                description=(
                    f"{len(promising):,} customers purchased within the last 90 days with an average "
                    f"net spend of {currency} {avg_hist:,.2f}, representing immediate second-order conversion headroom."
                ),
                impactEstimate=f"{currency} {float(promising_pred):,.2f} 90d growth pipeline",
                recommendedAction=(
                    "Enroll recent buyers into a 30-to-60 day cross-sell and repeat-order sequence "
                    "before recency decays past 90 days."
                ),
                cohortTarget="Promising",
            )
        )

    # 4. Signed net-negative / return-heavy accounts
    negative_accounts = [m for m in metrics if m.historical_revenue <= 0]
    if negative_accounts:
        neg_total = sum((m.historical_revenue for m in negative_accounts), start=Decimal("0.00"))
        neg_share = 100.0 * len(negative_accounts) / total_customers
        insights.append(
            ActionableInsightItem(
                id="INS-RISK-NEGATIVE-NET",
                type="risk",
                severity="medium",
                title=f"{len(negative_accounts):,} accounts hold non-positive net revenue",
                description=(
                    f"{len(negative_accounts):,} customers ({neg_share:.1f}% of snapshot) recorded cancellations "
                    f"or returns equal to or exceeding purchases, totaling {currency} {float(neg_total):,.2f} net."
                ),
                impactEstimate=f"{currency} {abs(float(neg_total)):,.2f} net credit exposure",
                recommendedAction=(
                    "Suppress discount promotions for negative-net accounts until return drivers "
                    "and order cancellation causes are reviewed."
                ),
                cohortTarget="At Risk",
            )
        )

    # 5. Dormant cohort efficiency
    dormant = [m for m in metrics if m.segment == "Dormant"]
    if dormant:
        dormant_pred = sum(
            (pred_by_customer.get(m.customer_id, Decimal("0.00")) for m in dormant),
            start=Decimal("0.00"),
        )
        dormant_share = 100.0 * len(dormant) / total_customers
        avg_dormant_pred = float(dormant_pred / len(dormant))
        insights.append(
            ActionableInsightItem(
                id="INS-EFFICIENCY-DORMANT",
                type="efficiency",
                severity="low",
                title=f"Reallocate acquisition budget away from {len(dormant):,} Dormant accounts",
                description=(
                    f"{len(dormant):,} Dormant customers ({dormant_share:.1f}% of portfolio) have been inactive "
                    f"for >180 days and yield only {currency} {avg_dormant_pred:,.2f} in average 90-day forecast."
                ),
                impactEstimate=f"{dormant_share:.1f}% cohort share ({len(dormant):,} accounts)",
                recommendedAction=(
                    "Restrict high-touch retention spend on Dormant single-order accounts and use "
                    "low-cost automated seasonal check-ins."
                ),
                cohortTarget="Dormant",
            )
        )

    return insights
