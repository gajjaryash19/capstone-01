"""Dataset workspace management and Action Center query service."""
from __future__ import annotations

from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import and_, delete, func, select
from sqlalchemy.orm import Session

from backend.app.db.models import (
    DEFAULT_DATASET_ID,
    SYSTEM_OWNER_ID,
    Customer,
    CustomerMetric,
    Dataset,
    EvaluationMetric,
    ModelRun,
    Prediction,
    UploadJob,
    ValidationReport,
    Workspace,
)
from backend.app.db.queries import resolve_workspace_scope, resolve_workspace_with_run
from backend.app.schemas.datasets import (
    ActionCenterResponse,
    ActionCustomerItem,
    DatasetListResponse,
    DatasetUpdateRequest,
    WorkspaceDatasetItem,
)


def list_user_datasets(db: Session, *, user_id: str) -> DatasetListResponse:
    """List datasets accessible to the user (user-owned uploads plus shared read-only demo)."""
    workspace = db.get(Workspace, user_id)
    workspace_name = workspace.name if workspace else "My Workspace"
    active_owner_id, active_dataset_id = resolve_workspace_scope(db, user_id)

    items_by_key: dict[tuple[str, str], WorkspaceDatasetItem] = {}

    customer_counts = {
        (row.owner_id, row.dataset_id): int(row.cnt or 0)
        for row in db.execute(
            select(
                Customer.owner_id,
                Customer.dataset_id,
                func.count(Customer.customer_id).label("cnt"),
            )
            .where(Customer.owner_id.in_([user_id, SYSTEM_OWNER_ID]))
            .group_by(Customer.owner_id, Customer.dataset_id)
        ).all()
    }

    latest_runs: dict[tuple[str, str], ModelRun] = {}
    for run in db.scalars(
        select(ModelRun)
        .where(ModelRun.owner_id.in_([user_id, SYSTEM_OWNER_ID]))
        .order_by(
            ModelRun.cutoff_date.desc(),
            ModelRun.created_at.desc(),
            ModelRun.model_run_id.desc(),
        )
    ).all():
        key = (run.owner_id, run.dataset_id)
        if key not in latest_runs:
            latest_runs[key] = run

    dataset_rows = db.scalars(
        select(Dataset)
        .where(Dataset.owner_id.in_([user_id, SYSTEM_OWNER_ID]))
        .order_by(Dataset.created_at.desc())
    ).all()

    for ds in dataset_rows:
        key = (ds.owner_id, ds.dataset_id)
        run = latest_runs.get(key)
        is_demo = ds.owner_id == SYSTEM_OWNER_ID
        items_by_key[key] = WorkspaceDatasetItem(
            datasetId=ds.dataset_id,
            ownerId=ds.owner_id,
            name=ds.name,
            sourceFilename=ds.source_filename,
            currency=ds.currency,
            horizonDays=ds.horizon_days,
            dateMin=ds.date_min.isoformat() if ds.date_min else None,
            dateMax=ds.date_max.isoformat() if ds.date_max else None,
            status=ds.status,
            customerCount=customer_counts.get(key, 0),
            modelRunId=run.model_run_id if run else None,
            isDemo=is_demo,
            isEditable=not is_demo and ds.owner_id == user_id,
            createdAt=ds.created_at.isoformat() if ds.created_at else None,
        )

    # Also surface datasets inserted directly by seed/test fixtures that predate explicit Dataset rows.
    for key, run in latest_runs.items():
        if key in items_by_key:
            continue
        owner_id, dataset_id = key
        is_demo = owner_id == SYSTEM_OWNER_ID
        items_by_key[key] = WorkspaceDatasetItem(
            datasetId=dataset_id,
            ownerId=owner_id,
            name=(
                "UCI Online Retail Demo"
                if (owner_id == SYSTEM_OWNER_ID and dataset_id == DEFAULT_DATASET_ID)
                else dataset_id
            ),
            sourceFilename=None,
            currency=run.currency,
            horizonDays=run.horizon_days,
            status=run.status,
            customerCount=customer_counts.get(key, 0),
            modelRunId=run.model_run_id,
            isDemo=is_demo,
            isEditable=not is_demo and owner_id == user_id,
            createdAt=run.created_at.isoformat() if run.created_at else None,
        )

    # Order user-owned datasets first (newest first), then system demo dataset(s).
    ordered = sorted(
        items_by_key.values(),
        key=lambda item: (1 if item.isDemo else 0, item.createdAt or ""),
        reverse=False,
    )
    user_items = sorted(
        [item for item in ordered if not item.isDemo],
        key=lambda item: item.createdAt or "",
        reverse=True,
    )
    demo_items = [item for item in ordered if item.isDemo]

    return DatasetListResponse(
        workspaceName=workspace_name,
        activeDatasetId=active_dataset_id,
        activeOwnerId=active_owner_id,
        datasets=[*user_items, *demo_items],
    )


def _require_editable_dataset(db: Session, *, user_id: str, dataset_id: str) -> Optional[Dataset]:
    if dataset_id == DEFAULT_DATASET_ID or user_id == SYSTEM_OWNER_ID:
        if db.get(Dataset, (SYSTEM_OWNER_ID, dataset_id)) is not None or db.scalar(
            select(ModelRun.model_run_id)
            .where(ModelRun.owner_id == SYSTEM_OWNER_ID, ModelRun.dataset_id == dataset_id)
            .limit(1)
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": {
                        "code": "DEMO_DATASET_READ_ONLY",
                        "message": "The shared demo dataset is read-only. Upload a CSV to customize or delete your own dataset.",
                        "field": "datasetId",
                    }
                },
            )

    dataset = db.get(Dataset, (user_id, dataset_id))
    has_runs = db.scalar(
        select(ModelRun.model_run_id)
        .where(ModelRun.owner_id == user_id, ModelRun.dataset_id == dataset_id)
        .limit(1)
    )
    has_customers = db.scalar(
        select(Customer.customer_id)
        .where(Customer.owner_id == user_id, Customer.dataset_id == dataset_id)
        .limit(1)
    )
    if dataset is None and has_runs is None and has_customers is None:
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
    return dataset


def update_user_dataset(
    db: Session,
    *,
    user_id: str,
    dataset_id: str,
    payload: DatasetUpdateRequest,
) -> WorkspaceDatasetItem:
    """Update editable metadata (name, currency, horizonDays) on a user-owned dataset."""
    dataset = _require_editable_dataset(db, user_id=user_id, dataset_id=dataset_id)
    if dataset is None:
        workspace = db.get(Workspace, user_id)
        if workspace is None:
            workspace = Workspace(id=user_id, owner_id=user_id, name="My Workspace")
            db.add(workspace)
            db.flush()
        dataset = Dataset(
            owner_id=user_id,
            dataset_id=dataset_id,
            workspace_id=workspace.id,
            name=dataset_id,
        )
        db.add(dataset)

    if payload.name is not None:
        dataset.name = payload.name.strip()
    if payload.currency is not None:
        dataset.currency = payload.currency.upper()
    if payload.horizonDays is not None:
        dataset.horizon_days = payload.horizonDays

    runs = db.scalars(
        select(ModelRun).where(ModelRun.owner_id == user_id, ModelRun.dataset_id == dataset_id)
    ).all()
    for run in runs:
        if payload.currency is not None:
            run.currency = payload.currency.upper()
        if payload.horizonDays is not None:
            run.horizon_days = payload.horizonDays

    jobs = db.scalars(
        select(UploadJob).where(UploadJob.owner_id == user_id, UploadJob.dataset_id == dataset_id)
    ).all()
    for job in jobs:
        if payload.currency is not None:
            job.currency = payload.currency.upper()
        if payload.horizonDays is not None:
            job.horizon_days = payload.horizonDays

    db.commit()
    db.refresh(dataset)
    listed = list_user_datasets(db, user_id=user_id)
    for item in listed.datasets:
        if item.ownerId == user_id and item.datasetId == dataset_id:
            return item
    raise HTTPException(status_code=404, detail="Dataset not found after update.")


def delete_user_dataset(db: Session, *, user_id: str, dataset_id: str) -> None:
    """Atomically remove all rows for a user-owned dataset."""
    _require_editable_dataset(db, user_id=user_id, dataset_id=dataset_id)

    run_ids = list(
        db.scalars(
            select(ModelRun.model_run_id).where(
                ModelRun.owner_id == user_id,
                ModelRun.dataset_id == dataset_id,
            )
        ).all()
    )

    if run_ids:
        db.execute(
            delete(EvaluationMetric).where(
                EvaluationMetric.owner_id == user_id,
                EvaluationMetric.model_run_id.in_(run_ids),
            )
        )
    db.execute(
        delete(ValidationReport).where(
            ValidationReport.owner_id == user_id,
            ValidationReport.dataset_id == dataset_id,
        )
    )
    db.execute(
        delete(Prediction).where(
            Prediction.owner_id == user_id,
            Prediction.dataset_id == dataset_id,
        )
    )
    db.execute(
        delete(CustomerMetric).where(
            CustomerMetric.owner_id == user_id,
            CustomerMetric.dataset_id == dataset_id,
        )
    )
    db.execute(
        delete(ModelRun).where(
            ModelRun.owner_id == user_id,
            ModelRun.dataset_id == dataset_id,
        )
    )
    db.execute(
        delete(Customer).where(
            Customer.owner_id == user_id,
            Customer.dataset_id == dataset_id,
        )
    )
    db.execute(
        delete(UploadJob).where(
            UploadJob.owner_id == user_id,
            (UploadJob.dataset_id == dataset_id) | (UploadJob.job_id == dataset_id),
        )
    )
    db.execute(
        delete(Dataset).where(
            Dataset.owner_id == user_id,
            Dataset.dataset_id == dataset_id,
        )
    )
    db.commit()


def build_action_center(
    db: Session,
    *,
    user_id: str,
    dataset_id: Optional[str] = None,
    limit: int = 20,
) -> ActionCenterResponse:
    """Return concrete, rule-based customer action queues strictly from stored snapshot metrics."""
    owner_id, resolved_dataset_id, latest_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
    )
    currency = latest_run.currency if latest_run else "GBP"
    cutoff_date = (
        latest_run.cutoff_date
        if latest_run is not None
        else db.scalar(
            select(func.max(CustomerMetric.snapshot_date)).where(
                CustomerMetric.owner_id == owner_id,
                CustomerMetric.dataset_id == resolved_dataset_id,
            )
        )
    )
    if cutoff_date is None:
        return ActionCenterResponse(datasetId=resolved_dataset_id, currency=currency)

    pred_join = (
        and_(
            Prediction.owner_id == CustomerMetric.owner_id,
            Prediction.dataset_id == CustomerMetric.dataset_id,
            Prediction.customer_id == CustomerMetric.customer_id,
            Prediction.model_run_id == latest_run.model_run_id,
        )
        if latest_run is not None
        else and_(Prediction.customer_id == "__never__")
    )

    rows = db.execute(
        select(
            Customer.customer_id,
            Customer.name,
            Customer.country,
            CustomerMetric.segment,
            CustomerMetric.churn_risk,
            CustomerMetric.recency_days,
            CustomerMetric.total_orders,
            CustomerMetric.historical_revenue,
            CustomerMetric.p_active,
            Prediction.predicted_90d_revenue,
        )
        .join(
            CustomerMetric,
            and_(
                CustomerMetric.owner_id == Customer.owner_id,
                CustomerMetric.dataset_id == Customer.dataset_id,
                CustomerMetric.customer_id == Customer.customer_id,
                CustomerMetric.snapshot_date == cutoff_date,
            ),
        )
        .outerjoin(Prediction, pred_join)
        .where(
            Customer.owner_id == owner_id,
            Customer.dataset_id == resolved_dataset_id,
        )
    ).all()

    best_going_quiet: list[ActionCustomerItem] = []
    likely_to_buy_soon: list[ActionCustomerItem] = []
    sleeping_customers: list[ActionCustomerItem] = []

    for row in rows:
        hist_rev = float(row.historical_revenue or 0.0)
        pred_clv = float(row.predicted_90d_revenue) if row.predicted_90d_revenue is not None else None
        p_active = float(row.p_active) if row.p_active is not None else None
        orders = int(row.total_orders or 0)
        recency = int(row.recency_days or 0)

        base_kwargs = {
            "customerId": row.customer_id,
            "name": row.name,
            "country": row.country,
            "segment": row.segment,
            "churnRisk": row.churn_risk,
            "recencyDays": recency,
            "totalOrders": orders,
            "historicalRevenue": round(hist_rev, 2),
            "predictedClv": round(pred_clv, 2) if pred_clv is not None else None,
            "pActive": round(p_active, 4) if p_active is not None else None,
        }

        if (
            orders >= 2
            and hist_rev > 0
            and (row.segment == "At Risk" or row.churn_risk == "high" or (recency > 90 and row.churn_risk == "moderate"))
        ):
            best_going_quiet.append(
                ActionCustomerItem(
                    **base_kwargs,
                    reason=f"{orders} past orders ({currency} {hist_rev:,.2f}), silent {recency} days since last order.",
                )
            )
        elif recency <= 90 and hist_rev > 0 and (row.segment in {"Champions", "Loyal", "Promising"} or row.churn_risk == "low"):
            likely_to_buy_soon.append(
                ActionCustomerItem(
                    **base_kwargs,
                    reason=f"Ordered {recency} days ago across {orders} orders — active buying cadence.",
                )
            )
        elif recency > 150 or row.segment in {"Dormant", "Needs Attention"}:
            sleeping_customers.append(
                ActionCustomerItem(
                    **base_kwargs,
                    reason=f"No orders in {recency} days ({orders} total orders logged).",
                )
            )

    best_going_quiet.sort(key=lambda item: item.historicalRevenue, reverse=True)
    likely_to_buy_soon.sort(key=lambda item: item.predictedClv or 0.0, reverse=True)
    sleeping_customers.sort(key=lambda item: item.recencyDays, reverse=True)

    return ActionCenterResponse(
        datasetId=resolved_dataset_id,
        currency=currency,
        cutoffDate=cutoff_date.isoformat(),
        bestGoingQuiet=best_going_quiet[:limit],
        likelyToBuySoon=likely_to_buy_soon[:limit],
        sleepingCustomers=sleeping_customers[:limit],
    )
