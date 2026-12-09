"""Shared SQLAlchemy query builders for latest snapshots and model runs."""
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session
from sqlalchemy.sql.selectable import ScalarSelect

from backend.app.db.models import Customer, CustomerMetric, ModelRun


def latest_model_run_id_subquery() -> ScalarSelect:
    """Return a scalar subquery selecting the most recent ModelRun ID."""
    return (
        select(ModelRun.model_run_id)
        .order_by(
            ModelRun.cutoff_date.desc(),
            ModelRun.created_at.desc(),
            ModelRun.model_run_id.desc(),
        )
        .limit(1)
        .scalar_subquery()
    )


def latest_customer_metric_date_subquery() -> ScalarSelect:
    """Return a correlated scalar subquery for each customer's latest metric snapshot date."""
    return (
        select(func.max(CustomerMetric.snapshot_date))
        .where(CustomerMetric.customer_id == Customer.customer_id)
        .correlate(Customer)
        .scalar_subquery()
    )


def get_latest_model_run(
    db: Session,
    *,
    horizon_days: Optional[int] = None,
) -> Optional[ModelRun]:
    """Fetch the most recent ModelRun record, optionally filtered by horizon_days."""
    query = select(ModelRun)
    if horizon_days is not None:
        query = query.where(ModelRun.horizon_days == horizon_days)
    query = query.order_by(
        ModelRun.cutoff_date.desc(),
        ModelRun.created_at.desc(),
        ModelRun.model_run_id.desc(),
    ).limit(1)
    return db.scalars(query).first()
