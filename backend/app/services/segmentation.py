"""Deterministic RFM segmentation and churn-risk scoring service."""
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app.db.models import CustomerMetric, DEFAULT_DATASET_ID, SYSTEM_OWNER_ID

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
    Deterministically classify one customer snapshot into an RFM cohort and churn risk tier.

    - `p_active` models retention likelihood from recency decay, repeat-order boost,
      and net-negative return penalty, bounded in [0.0500, 0.9500].
    - `churn_probability = 1 - p_active`, rounded to 4 decimal places.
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


def score_snapshot_metrics(
    db: Session,
    *,
    owner_id: str = SYSTEM_OWNER_ID,
    dataset_id: str = DEFAULT_DATASET_ID,
    snapshot_date: Optional[date] = None,
    overwrite: bool = False,
    commit: bool = True,
) -> int:
    """
    Populate segment, churn_risk, churn_probability, and p_active on CustomerMetric rows.

    By default targets the latest snapshot_date for (owner_id, dataset_id) and only
    fills missing fields unless `overwrite=True`. Returns the number of updated rows.
    """
    target_date = snapshot_date or db.scalar(
        select(func.max(CustomerMetric.snapshot_date)).where(
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
        )
    )
    if target_date is None:
        return 0

    rows = db.scalars(
        select(CustomerMetric).where(
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
            CustomerMetric.snapshot_date == target_date,
        )
    ).all()

    updated = 0
    for row in rows:
        classification = classify_rfm_customer(
            recency_days=row.recency_days,
            frequency=row.frequency,
            historical_revenue=row.historical_revenue,
        )
        changed = False
        for field_name in ("segment", "churn_risk", "churn_probability", "p_active"):
            current = getattr(row, field_name)
            target_val = getattr(classification, field_name)
            if overwrite or current is None:
                if current != target_val:
                    setattr(row, field_name, target_val)
                    changed = True
        if changed:
            updated += 1

    if commit:
        db.commit()
    else:
        db.flush()

    return updated
