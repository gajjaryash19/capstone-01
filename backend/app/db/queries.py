"""Shared SQLAlchemy query builders for tenant-scoped snapshots and model runs."""
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session
from sqlalchemy.sql.selectable import ScalarSelect

from backend.app.db.models import (
    DEFAULT_DATASET_ID,
    SYSTEM_OWNER_ID,
    Customer,
    CustomerMetric,
    ModelRun,
)


def resolve_workspace_scope(db: Session, user_id: str) -> tuple[str, str]:
    """
    Resolve the active (owner_id, dataset_id) workspace for a user.

    Returns the user's most recently created dataset when present; otherwise falls
    back to the shared read-only baseline owned by SYSTEM_OWNER_ID.
    """
    user_run_ds = (
        select(ModelRun.dataset_id)
        .where(ModelRun.owner_id == user_id)
        .order_by(
            ModelRun.created_at.desc(),
            ModelRun.cutoff_date.desc(),
            ModelRun.model_run_id.desc(),
        )
        .limit(1)
        .scalar_subquery()
    )
    user_cust_ds = (
        select(Customer.dataset_id)
        .where(Customer.owner_id == user_id)
        .order_by(Customer.created_at.desc())
        .limit(1)
        .scalar_subquery()
    )
    sys_run_ds = (
        select(ModelRun.dataset_id)
        .where(ModelRun.owner_id == SYSTEM_OWNER_ID)
        .order_by(
            ModelRun.created_at.desc(),
            ModelRun.cutoff_date.desc(),
            ModelRun.model_run_id.desc(),
        )
        .limit(1)
        .scalar_subquery()
    )

    u_run, u_cust, s_run = db.execute(
        select(
            user_run_ds.label("user_run_ds"),
            user_cust_ds.label("user_cust_ds"),
            sys_run_ds.label("sys_run_ds"),
        )
    ).one()

    if u_run is not None:
        return user_id, u_run
    if u_cust is not None:
        return user_id, u_cust
    if s_run is not None:
        return SYSTEM_OWNER_ID, s_run
    return SYSTEM_OWNER_ID, DEFAULT_DATASET_ID


def resolve_workspace_with_run(
    db: Session,
    user_id: str,
    *,
    horizon_days: Optional[int] = None,
) -> tuple[str, str, Optional[ModelRun]]:
    """
    Resolve active (owner_id, dataset_id) and its latest ModelRun without duplicating lookups.
    """
    owner_id, dataset_id = resolve_workspace_scope(db, user_id)
    latest_run = get_latest_model_run(
        db,
        owner_id=owner_id,
        dataset_id=dataset_id,
        horizon_days=horizon_days,
    )
    return owner_id, dataset_id, latest_run


def latest_model_run_id_subquery(
    owner_id: str = SYSTEM_OWNER_ID,
    dataset_id: str = DEFAULT_DATASET_ID,
) -> ScalarSelect:
    """Return a scalar subquery selecting the most recent ModelRun ID for an owner+dataset."""
    return (
        select(ModelRun.model_run_id)
        .where(
            ModelRun.owner_id == owner_id,
            ModelRun.dataset_id == dataset_id,
        )
        .order_by(
            ModelRun.cutoff_date.desc(),
            ModelRun.created_at.desc(),
            ModelRun.model_run_id.desc(),
        )
        .limit(1)
        .scalar_subquery()
    )


def latest_customer_metric_date_subquery(
    owner_id: str = SYSTEM_OWNER_ID,
    dataset_id: str = DEFAULT_DATASET_ID,
) -> ScalarSelect:
    """Return a correlated scalar subquery for each customer's latest metric snapshot date."""
    return (
        select(func.max(CustomerMetric.snapshot_date))
        .where(
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
            CustomerMetric.customer_id == Customer.customer_id,
        )
        .correlate(Customer)
        .scalar_subquery()
    )


def get_latest_model_run(
    db: Session,
    *,
    owner_id: str = SYSTEM_OWNER_ID,
    dataset_id: str = DEFAULT_DATASET_ID,
    horizon_days: Optional[int] = None,
) -> Optional[ModelRun]:
    """Fetch the most recent ModelRun record for an owner+dataset."""
    query = select(ModelRun).where(
        ModelRun.owner_id == owner_id,
        ModelRun.dataset_id == dataset_id,
    )
    if horizon_days is not None:
        query = query.where(ModelRun.horizon_days == horizon_days)
    query = query.order_by(
        ModelRun.cutoff_date.desc(),
        ModelRun.created_at.desc(),
        ModelRun.model_run_id.desc(),
    ).limit(1)
    return db.scalars(query).first()
