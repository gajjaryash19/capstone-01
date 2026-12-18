"""Shared deterministic RFM segmentation and churn-risk classification rules."""
from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

PROB_PRECISION = Decimal("0.0001")

SEGMENT_ORDER = (
    "Champions",
    "Loyal",
    "Promising",
    "At Risk",
    "Needs Attention",
    "Dormant",
)


@dataclass(frozen=True)
class RfmClassification:
    segment: str
    churn_risk: str
    churn_probability: Decimal
    p_active: Decimal


def classify_rfm_customer(
    recency_days: int,
    frequency: int,
    historical_revenue: Decimal | float,
) -> RfmClassification:
    """
    Deterministically classify one customer snapshot into an RFM cohort and rule-based churn tier.
    """
    rev = float(historical_revenue)
    rec_factor = 1.0 / (1.0 + (max(0, recency_days) / 120.0) ** 1.5)
    freq_factor = min(0.15, 0.03 * max(0, frequency - 1))
    penalty = 0.08 if rev <= 0 else 0.0

    raw_p_active = max(0.05, min(0.95, rec_factor + freq_factor - penalty))
    p_active = Decimal(str(raw_p_active)).quantize(PROB_PRECISION, rounding=ROUND_HALF_UP)
    churn_probability = (Decimal("1.0000") - p_active).quantize(
        PROB_PRECISION, rounding=ROUND_HALF_UP
    )

    if churn_probability >= Decimal("0.6500"):
        churn_risk = "high"
    elif churn_probability >= Decimal("0.3500"):
        churn_risk = "moderate"
    else:
        churn_risk = "low"

    if recency_days <= 45 and frequency >= 5 and rev > 0:
        segment = "Champions"
    elif recency_days <= 120 and frequency >= 3 and rev > 0:
        segment = "Loyal"
    elif recency_days <= 90 and rev > 0:
        segment = "Promising"
    elif (120 < recency_days <= 365 and frequency >= 2) or (rev <= 0 and recency_days <= 365):
        segment = "At Risk"
    elif 90 < recency_days <= 180:
        segment = "Needs Attention"
    else:
        segment = "Dormant"

    return RfmClassification(
        segment=segment,
        churn_risk=churn_risk,
        churn_probability=churn_probability,
        p_active=p_active,
    )
