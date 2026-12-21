"""Dataset workspace management and Action Center query service."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid

from fastapi import HTTPException, status
from sqlalchemy import and_, delete, func, select
from sqlalchemy.orm import Session

from backend.app.core.cache import invalidate_owner_summary_cache
from backend.app.db.models import (
    DEFAULT_DATASET_ID,
    SYSTEM_OWNER_ID,
    AuditLog,
    ColumnMappingPreset,
    Customer,
    CustomerMetric,
    Dataset,
    EvaluationMetric,
    ModelRun,
    Prediction,
    UploadJob,
    ValidationReport,
    Workspace,
    WorkspaceMember,
)
from backend.app.db.queries import (
    get_shared_workspace_roles,
    resolve_workspace_scope,
    resolve_workspace_with_run,
)
from backend.app.schemas.datasets import (
    ActionCenterResponse,
    ActionCustomerItem,
    DatasetListResponse,
    DatasetUpdateRequest,
    WorkspaceDatasetItem,
    WorkspaceDeleteResponse,
    WorkspaceMemberInviteRequest,
    WorkspaceMemberItem,
    WorkspaceMemberListResponse,
)
from backend.app.services.audit_service import record_audit_event
from backend.app.services.model_artifact_service import delete_model_artifact


def list_user_datasets(
    db: Session,
    *,
    user_id: str,
    verified_email: Optional[str] = None,
) -> DatasetListResponse:
    """List datasets accessible to the user (owned, verified shared team, plus read-only demo)."""
    workspace = db.get(Workspace, user_id)
    workspace_name = workspace.name if workspace else "My Workspace"
    shared_roles = get_shared_workspace_roles(db, verified_email)
    shared_owner_ids = [oid for oid in shared_roles if oid != user_id]
    visible_owner_ids = [user_id, *shared_owner_ids, SYSTEM_OWNER_ID]
    active_owner_id, active_dataset_id = resolve_workspace_scope(
        db,
        user_id,
        verified_email=verified_email,
    )

    items_by_key: dict[tuple[str, str], WorkspaceDatasetItem] = {}

    customer_counts = {
        (row.owner_id, row.dataset_id): int(row.cnt or 0)
        for row in db.execute(
            select(
                Customer.owner_id,
                Customer.dataset_id,
                func.count(Customer.customer_id).label("cnt"),
            )
            .where(Customer.owner_id.in_(visible_owner_ids))
            .group_by(Customer.owner_id, Customer.dataset_id)
        ).all()
    }

    latest_runs: dict[tuple[str, str], ModelRun] = {}
    for run in db.scalars(
        select(ModelRun)
        .where(ModelRun.owner_id.in_(visible_owner_ids))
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
        .where(Dataset.owner_id.in_(visible_owner_ids))
        .order_by(Dataset.created_at.desc())
    ).all()

    for ds in dataset_rows:
        key = (ds.owner_id, ds.dataset_id)
        run = latest_runs.get(key)
        is_demo = ds.owner_id == SYSTEM_OWNER_ID
        is_editable = not is_demo and (
            ds.owner_id == user_id or shared_roles.get(ds.owner_id) == "editor"
        )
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
            retrainSchedule=getattr(ds, "retrain_schedule", "manual") or "manual",
            customerCount=customer_counts.get(key, 0),
            modelRunId=run.model_run_id if run else None,
            isDemo=is_demo,
            isEditable=is_editable,
            createdAt=ds.created_at.isoformat() if ds.created_at else None,
        )

    # Also surface datasets inserted directly by seed/test fixtures that predate explicit Dataset rows.
    for key, run in latest_runs.items():
        if key in items_by_key:
            continue
        owner_id, dataset_id = key
        is_demo = owner_id == SYSTEM_OWNER_ID
        is_editable = not is_demo and (
            owner_id == user_id or shared_roles.get(owner_id) == "editor"
        )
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
            isEditable=is_editable,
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


def _dataset_exists(db: Session, owner_id: str, dataset_id: str) -> tuple[Optional[Dataset], bool]:
    dataset = db.get(Dataset, (owner_id, dataset_id))
    has_runs = db.scalar(
        select(ModelRun.model_run_id)
        .where(ModelRun.owner_id == owner_id, ModelRun.dataset_id == dataset_id)
        .limit(1)
    )
    has_customers = db.scalar(
        select(Customer.customer_id)
        .where(Customer.owner_id == owner_id, Customer.dataset_id == dataset_id)
        .limit(1)
    )
    return dataset, (dataset is not None or has_runs is not None or has_customers is not None)


def _require_editable_dataset(
    db: Session,
    *,
    user_id: str,
    dataset_id: str,
    verified_email: Optional[str] = None,
) -> Optional[Dataset]:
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

    dataset, exists_for_owner = _dataset_exists(db, user_id, dataset_id)
    if exists_for_owner:
        return dataset

    shared_roles = get_shared_workspace_roles(db, verified_email)
    for shared_owner_id in shared_roles:
        if shared_owner_id == user_id:
            continue
        _, exists_shared = _dataset_exists(db, shared_owner_id, dataset_id)
        if exists_shared:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": {
                        "code": "OWNER_REQUIRED",
                        "message": "Only the workspace owner can delete this dataset.",
                        "field": "datasetId",
                    }
                },
            )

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


def _resolve_dataset_for_update(
    db: Session,
    *,
    user_id: str,
    dataset_id: str,
    verified_email: Optional[str] = None,
) -> tuple[str, Optional[Dataset]]:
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

    dataset, exists_for_owner = _dataset_exists(db, user_id, dataset_id)
    if exists_for_owner:
        return user_id, dataset

    shared_roles = get_shared_workspace_roles(db, verified_email)
    for shared_owner_id, role in shared_roles.items():
        if shared_owner_id == user_id:
            continue
        shared_dataset, exists_shared = _dataset_exists(db, shared_owner_id, dataset_id)
        if exists_shared:
            if role != "editor":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail={
                        "error": {
                            "code": "EDITOR_ROLE_REQUIRED",
                            "message": "View-only teammates cannot edit dataset settings.",
                            "field": "datasetId",
                        }
                    },
                )
            return shared_owner_id, shared_dataset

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


def update_user_dataset(
    db: Session,
    *,
    user_id: str,
    dataset_id: str,
    payload: DatasetUpdateRequest,
    verified_email: Optional[str] = None,
) -> WorkspaceDatasetItem:
    """Update editable metadata (name, currency, horizonDays) on an owned or editor-shared dataset."""
    target_owner_id, dataset = _resolve_dataset_for_update(
        db,
        user_id=user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
    )
    if dataset is None:
        workspace = db.get(Workspace, target_owner_id)
        if workspace is None:
            workspace = Workspace(id=target_owner_id, owner_id=target_owner_id, name="My Workspace")
            db.add(workspace)
            db.flush()
        dataset = Dataset(
            owner_id=target_owner_id,
            dataset_id=dataset_id,
            workspace_id=workspace.id,
            name=dataset_id,
        )
        db.add(dataset)

    changed_fields: dict[str, object] = {}
    if payload.name is not None:
        cleaned_name = payload.name.strip()
        if cleaned_name != dataset.name:
            changed_fields["name"] = cleaned_name
        dataset.name = cleaned_name
    if payload.currency is not None:
        next_currency = payload.currency.upper()
        if next_currency != dataset.currency:
            changed_fields["currency"] = next_currency
        dataset.currency = next_currency
    if payload.horizonDays is not None:
        if payload.horizonDays != dataset.horizon_days:
            changed_fields["horizonDays"] = payload.horizonDays
        dataset.horizon_days = payload.horizonDays
    if payload.retrainSchedule is not None:
        if payload.retrainSchedule != getattr(dataset, "retrain_schedule", "manual"):
            changed_fields["retrainSchedule"] = payload.retrainSchedule
        dataset.retrain_schedule = payload.retrainSchedule
        if payload.retrainSchedule == "weekly":
            dataset.next_retrain_at = datetime.now(timezone.utc) + timedelta(days=7)
        elif payload.retrainSchedule == "monthly":
            dataset.next_retrain_at = datetime.now(timezone.utc) + timedelta(days=30)
        else:
            dataset.next_retrain_at = None

    runs = db.scalars(
        select(ModelRun).where(
            ModelRun.owner_id == target_owner_id,
            ModelRun.dataset_id == dataset_id,
        )
    ).all()
    for run in runs:
        if payload.currency is not None:
            run.currency = payload.currency.upper()
        if payload.horizonDays is not None:
            run.horizon_days = payload.horizonDays

    # upload_jobs remain strictly owner-private under PostgreSQL RLS.
    if target_owner_id == user_id:
        jobs = db.scalars(
            select(UploadJob).where(
                UploadJob.owner_id == target_owner_id,
                UploadJob.dataset_id == dataset_id,
            )
        ).all()
        for job in jobs:
            if payload.currency is not None:
                job.currency = payload.currency.upper()
            if payload.horizonDays is not None:
                job.horizon_days = payload.horizonDays

    audit_details = dict(changed_fields or {"updated": True})
    if target_owner_id != user_id:
        audit_details["updatedBy"] = user_id

    record_audit_event(
        db,
        owner_id=target_owner_id,
        action="dataset.updated",
        resource_type="dataset",
        resource_id=dataset_id,
        resource_name=dataset.name,
        details=audit_details,
    )

    db.commit()
    invalidate_owner_summary_cache(target_owner_id)
    db.refresh(dataset)
    listed = list_user_datasets(db, user_id=user_id, verified_email=verified_email)
    for item in listed.datasets:
        if item.ownerId == target_owner_id and item.datasetId == dataset_id:
            return item
    raise HTTPException(status_code=404, detail="Dataset not found after update.")


def delete_user_dataset(
    db: Session,
    *,
    user_id: str,
    dataset_id: str,
    verified_email: Optional[str] = None,
) -> None:
    """Atomically remove all rows for a user-owned dataset and record an audit event."""
    dataset = _require_editable_dataset(
        db,
        user_id=user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
    )
    dataset_name = dataset.name if dataset is not None else dataset_id

    run_rows = list(
        db.scalars(
            select(ModelRun).where(
                ModelRun.owner_id == user_id,
                ModelRun.dataset_id == dataset_id,
            )
        ).all()
    )
    run_ids = [r.model_run_id for r in run_rows]
    artifact_paths = [r.artifact_path for r in run_rows]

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
    record_audit_event(
        db,
        owner_id=user_id,
        action="dataset.deleted",
        resource_type="dataset",
        resource_id=dataset_id,
        resource_name=dataset_name,
    )
    db.commit()
    for path in artifact_paths:
        delete_model_artifact(path)
    invalidate_owner_summary_cache(user_id)


def delete_user_workspace(db: Session, *, user_id: str) -> WorkspaceDeleteResponse:
    """Permanently delete a user's entire workspace, datasets, upload history, and saved mappings."""
    if user_id == SYSTEM_OWNER_ID:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "SYSTEM_WORKSPACE_PROTECTED",
                    "message": "The shared demo workspace cannot be deleted.",
                    "field": None,
                }
            },
        )

    datasets_deleted = int(
        db.scalar(select(func.count()).select_from(Dataset).where(Dataset.owner_id == user_id)) or 0
    )
    upload_jobs_deleted = int(
        db.scalar(select(func.count()).select_from(UploadJob).where(UploadJob.owner_id == user_id))
        or 0
    )
    customers_deleted = int(
        db.scalar(select(func.count()).select_from(Customer).where(Customer.owner_id == user_id))
        or 0
    )

    artifact_paths = db.scalars(
        select(ModelRun.artifact_path).where(ModelRun.owner_id == user_id)
    ).all()

    for model_cls in (
        EvaluationMetric,
        ValidationReport,
        Prediction,
        CustomerMetric,
        ModelRun,
        Customer,
        UploadJob,
        Dataset,
        ColumnMappingPreset,
        AuditLog,
        WorkspaceMember,
        Workspace,
    ):
        db.execute(delete(model_cls).where(model_cls.owner_id == user_id))

    db.commit()
    for path in artifact_paths:
        delete_model_artifact(path)
    invalidate_owner_summary_cache(user_id)
    return WorkspaceDeleteResponse(
        status="deleted",
        datasetsDeleted=datasets_deleted,
        uploadJobsDeleted=upload_jobs_deleted,
        customersDeleted=customers_deleted,
    )


def list_workspace_members(db: Session, *, user_id: str) -> WorkspaceMemberListResponse:
    """List collaborators invited to the user's workspace."""
    rows = list(
        db.scalars(
            select(WorkspaceMember)
            .where(WorkspaceMember.owner_id == user_id)
            .order_by(WorkspaceMember.created_at.desc())
        ).all()
    )
    return WorkspaceMemberListResponse(
        members=[
            WorkspaceMemberItem(
                id=row.id,
                memberEmail=row.member_email,
                role=row.role,
                status=row.status,
                createdAt=row.created_at.isoformat(),
            )
            for row in rows
        ]
    )


def invite_workspace_member(
    db: Session,
    *,
    user_id: str,
    payload: WorkspaceMemberInviteRequest,
) -> WorkspaceMemberItem:
    """Invite or update a team collaborator in the user's store workspace."""
    normalized_email = payload.email.strip().lower()
    if "@" not in normalized_email or "." not in normalized_email.split("@")[-1]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": {
                    "code": "INVALID_EMAIL",
                    "message": "Please enter a valid teammate email address.",
                    "field": "email",
                }
            },
        )

    workspace = db.get(Workspace, user_id)
    if workspace is None:
        workspace = Workspace(id=user_id, owner_id=user_id, name="My Workspace")
        db.add(workspace)
        db.flush()

    existing = db.scalar(
        select(WorkspaceMember).where(
            WorkspaceMember.workspace_id == workspace.id,
            WorkspaceMember.member_email == normalized_email,
        )
    )
    if existing is not None:
        existing.role = payload.role
        db.commit()
        db.refresh(existing)
        member = existing
    else:
        member = WorkspaceMember(
            id=uuid.uuid4().hex,
            owner_id=user_id,
            workspace_id=workspace.id,
            member_email=normalized_email,
            role=payload.role,
            status="invited",
        )
        db.add(member)
        record_audit_event(
            db,
            owner_id=user_id,
            action="workspace.member_invited",
            resource_type="workspace_member",
            resource_id=member.id,
            resource_name=normalized_email,
            details={"role": payload.role},
        )
        db.commit()
        db.refresh(member)

    return WorkspaceMemberItem(
        id=member.id,
        memberEmail=member.member_email,
        role=member.role,
        status=member.status,
        createdAt=member.created_at.isoformat(),
    )


def remove_workspace_member(db: Session, *, user_id: str, member_id: str) -> None:
    """Revoke a teammate's workspace invitation/membership."""
    member = db.get(WorkspaceMember, member_id)
    if member is None or member.owner_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "MEMBER_NOT_FOUND",
                    "message": "Workspace member was not found.",
                    "field": "member_id",
                }
            },
        )
    email = member.member_email
    db.delete(member)
    record_audit_event(
        db,
        owner_id=user_id,
        action="workspace.member_removed",
        resource_type="workspace_member",
        resource_id=member_id,
        resource_name=email,
    )
    db.commit()


def build_action_center(
    db: Session,
    *,
    user_id: str,
    dataset_id: Optional[str] = None,
    verified_email: Optional[str] = None,
    limit: int = 20,
) -> ActionCenterResponse:
    """Return concrete, rule-based customer action queues strictly from stored snapshot metrics."""
    owner_id, resolved_dataset_id, latest_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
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
            Customer.email,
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
            "email": row.email if owner_id == user_id else None,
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
