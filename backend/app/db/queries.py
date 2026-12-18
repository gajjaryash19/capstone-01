"""Shared SQLAlchemy query builders, decimal rounding, and chunked write helpers."""
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, Iterable, Optional

from fastapi import HTTPException, status
from sqlalchemy import exists, func, select
from sqlalchemy.orm import Session
from sqlalchemy.sql.selectable import ScalarSelect

from backend.app.db.models import (
    DEFAULT_DATASET_ID,
    SYSTEM_OWNER_ID,
    Customer,
    CustomerMetric,
    Dataset,
    ModelRun,
    Workspace,
)


def _dataset_exists_for_owner(db: Session, owner_id: str, dataset_id: str) -> bool:
    return bool(
        db.scalar(
            select(
                exists().where(Dataset.owner_id == owner_id, Dataset.dataset_id == dataset_id)
                | exists().where(ModelRun.owner_id == owner_id, ModelRun.dataset_id == dataset_id)
                | exists().where(Customer.owner_id == owner_id, Customer.dataset_id == dataset_id)
            )
        )
    )


def ensure_workspace_and_dataset(
    db: Session,
    *,
    owner_id: str,
    dataset_id: str,
    name: str,
    source_filename: Optional[str] = None,
    currency: str = "GBP",
    horizon_days: int = 90,
    date_min: Optional[date] = None,
    date_max: Optional[date] = None,
    dataset_status: str = "ready",
) -> Dataset:
    """Idempotently ensure Workspace and Dataset metadata rows exist for an owner+dataset."""
    workspace = db.get(Workspace, owner_id)
    if workspace is None:
        workspace = Workspace(
            id=owner_id,
            owner_id=owner_id,
            name="Demo Workspace" if owner_id == SYSTEM_OWNER_ID else "My Workspace",
        )
        db.add(workspace)
        db.flush()

    dataset = db.get(Dataset, (owner_id, dataset_id))
    if dataset is None:
        dataset = Dataset(
            owner_id=owner_id,
            dataset_id=dataset_id,
            workspace_id=workspace.id,
            name=name[:255],
            source_filename=source_filename[:255] if source_filename else None,
            currency=currency.upper(),
            horizon_days=horizon_days,
            date_min=date_min,
            date_max=date_max,
            status=dataset_status,
        )
        db.add(dataset)
        db.flush()
    else:
        if source_filename and not dataset.source_filename:
            dataset.source_filename = source_filename[:255]
        if date_min and dataset.date_min is None:
            dataset.date_min = date_min
        if date_max and dataset.date_max is None:
            dataset.date_max = date_max
        if dataset_status:
            dataset.status = dataset_status
    return dataset


def resolve_workspace_scope(
    db: Session,
    user_id: str,
    *,
    dataset_id: Optional[str] = None,
) -> tuple[str, str]:
    """
    Resolve the active (owner_id, dataset_id) workspace for a user.

    When `dataset_id` is supplied, validates ownership (or explicit access to the shared
    read-only SYSTEM_OWNER_ID demo dataset). Otherwise returns the user's most recent dataset
    or falls back to the shared baseline.
    """
    if dataset_id is not None:
        target_id = dataset_id.strip()
        if target_id:
            if _dataset_exists_for_owner(db, user_id, target_id):
                return user_id, target_id
            if user_id != SYSTEM_OWNER_ID and _dataset_exists_for_owner(db, SYSTEM_OWNER_ID, target_id):
                return SYSTEM_OWNER_ID, target_id
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "DATASET_NOT_FOUND",
                    "message": f"Dataset '{dataset_id}' was not found in your workspace.",
                    "field": "datasetId",
                }
            },
        )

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
    dataset_id: Optional[str] = None,
    horizon_days: Optional[int] = None,
) -> tuple[str, str, Optional[ModelRun]]:
    """
    Resolve active (owner_id, dataset_id) and its latest ModelRun without duplicating lookups.
    """
    owner_id, resolved_dataset_id = resolve_workspace_scope(db, user_id, dataset_id=dataset_id)
    latest_run = get_latest_model_run(
        db,
        owner_id=owner_id,
        dataset_id=resolved_dataset_id,
        horizon_days=horizon_days,
    )
    return owner_id, resolved_dataset_id, latest_run


BULK_CHUNK_SIZE = 1000


def iter_chunks(
    items: list[Dict[str, Any]],
    size: int = BULK_CHUNK_SIZE,
) -> Iterable[list[Dict[str, Any]]]:
    """Yield fixed-size slices for chunked SQLAlchemy bulk operations."""
    for idx in range(0, len(items), size):
        yield items[idx : idx + size]


def round_decimal(val: Decimal | float | int, quant: Decimal) -> Decimal:
    """Quantize a numeric value using standard financial half-up rounding."""
    raw = val if isinstance(val, Decimal) else Decimal(str(float(val)))
    return raw.quantize(quant, rounding=ROUND_HALF_UP)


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
