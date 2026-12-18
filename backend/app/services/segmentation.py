"""Deterministic RFM segmentation and churn-risk database persistence service."""
from datetime import date
from typing import Optional

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from backend.app.db.models import CustomerMetric, DEFAULT_DATASET_ID, SYSTEM_OWNER_ID
from backend.app.db.queries import iter_chunks
from clv_core.segmentation import (
    PROB_PRECISION,
    SEGMENT_ORDER,
    RfmClassification,
    classify_rfm_customer,
)

__all__ = [
    "PROB_PRECISION",
    "SEGMENT_ORDER",
    "RfmClassification",
    "classify_rfm_customer",
    "score_snapshot_metrics",
]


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

    rows = db.execute(
        select(
            CustomerMetric.id,
            CustomerMetric.recency_days,
            CustomerMetric.frequency,
            CustomerMetric.historical_revenue,
            CustomerMetric.segment,
            CustomerMetric.churn_risk,
            CustomerMetric.churn_probability,
            CustomerMetric.p_active,
        ).where(
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
            CustomerMetric.snapshot_date == target_date,
        )
    ).all()

    update_mappings: list[dict] = []
    for row in rows:
        classification = classify_rfm_customer(
            recency_days=row.recency_days,
            frequency=row.frequency,
            historical_revenue=row.historical_revenue,
        )
        new_segment = (
            classification.segment
            if (overwrite or row.segment is None)
            else row.segment
        )
        new_churn_risk = (
            classification.churn_risk
            if (overwrite or row.churn_risk is None)
            else row.churn_risk
        )
        new_churn_prob = (
            classification.churn_probability
            if (overwrite or row.churn_probability is None)
            else row.churn_probability
        )
        new_p_active = (
            classification.p_active
            if (overwrite or row.p_active is None)
            else row.p_active
        )
        if (
            new_segment != row.segment
            or new_churn_risk != row.churn_risk
            or new_churn_prob != row.churn_probability
            or new_p_active != row.p_active
        ):
            update_mappings.append(
                {
                    "id": row.id,
                    "segment": new_segment,
                    "churn_risk": new_churn_risk,
                    "churn_probability": new_churn_prob,
                    "p_active": new_p_active,
                }
            )

    for chunk in iter_chunks(update_mappings):
        db.execute(update(CustomerMetric), chunk)

    if commit:
        db.commit()
    else:
        db.flush()

    return len(update_mappings)
