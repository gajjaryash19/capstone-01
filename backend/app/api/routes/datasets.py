"""Thin route handlers for dataset workspace management and Action Center endpoints."""
from typing import Optional

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_tenant_db
from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.schemas.datasets import (
    ActionCenterResponse,
    AuditLogListResponse,
    DatasetListResponse,
    DatasetUpdateRequest,
    WorkspaceDatasetItem,
    WorkspaceDeleteResponse,
    WorkspaceMemberInviteRequest,
    WorkspaceMemberItem,
    WorkspaceMemberListResponse,
)
from backend.app.schemas.errors import StandardErrorResponse
from backend.app.services.audit_service import list_audit_events
from backend.app.services.customer_service import export_dataset_customers_csv
from backend.app.services.dataset_service import (
    build_action_center,
    delete_user_dataset,
    delete_user_workspace,
    invite_workspace_member,
    list_user_datasets,
    list_workspace_members,
    remove_workspace_member,
    update_user_dataset,
)

router = APIRouter(tags=["Datasets & Actions"])


@router.get("/datasets", response_model=DatasetListResponse)
def list_datasets(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """List user-owned datasets, verified shared team datasets, plus the shared demo baseline."""
    return list_user_datasets(
        db,
        user_id=current_user.user_id,
        verified_email=current_user.verified_email,
    )


@router.patch(
    "/datasets/{dataset_id}",
    response_model=WorkspaceDatasetItem,
    responses={403: {"model": StandardErrorResponse}, 404: {"model": StandardErrorResponse}},
)
def update_dataset(
    dataset_id: str,
    payload: DatasetUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Update name, currency, horizon, or retrain schedule on an owned or editor-shared dataset."""
    return update_user_dataset(
        db,
        user_id=current_user.user_id,
        dataset_id=dataset_id,
        payload=payload,
        verified_email=current_user.verified_email,
    )


@router.delete(
    "/datasets/{dataset_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={403: {"model": StandardErrorResponse}, 404: {"model": StandardErrorResponse}},
)
def delete_dataset(
    dataset_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Delete a user-owned dataset and all derived analytics records."""
    delete_user_dataset(
        db,
        user_id=current_user.user_id,
        dataset_id=dataset_id,
        verified_email=current_user.verified_email,
    )


@router.delete(
    "/workspace",
    response_model=WorkspaceDeleteResponse,
    responses={403: {"model": StandardErrorResponse}},
)
def delete_workspace(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Permanently delete the user's entire workspace, datasets, upload history, and saved mappings."""
    return delete_user_workspace(db, user_id=current_user.user_id)


@router.get("/audit-logs", response_model=AuditLogListResponse)
def get_audit_logs(
    limit: int = Query(25, ge=1, le=100, description="Max activity log entries to return"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Return the authenticated user's dataset activity log."""
    return list_audit_events(db, owner_id=current_user.user_id, limit=limit)


@router.get(
    "/datasets/{dataset_id}/export/customers.csv",
    responses={404: {"model": StandardErrorResponse}},
)
def export_customers_csv(
    dataset_id: str,
    segment: Optional[str] = Query(None, max_length=50),
    churnRisk: Optional[str] = Query(None, max_length=20),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Download a formula-injection-protected CSV of all customers in a dataset."""
    csv_payload, filename = export_dataset_customers_csv(
        db,
        user_id=current_user.user_id,
        dataset_id=dataset_id,
        verified_email=current_user.verified_email,
        segment=segment,
        churn_risk=churnRisk,
    )
    return Response(
        content=csv_payload,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/workspace/members", response_model=WorkspaceMemberListResponse)
def get_workspace_members(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """List collaborators invited to share the user's store workspace."""
    return list_workspace_members(db, user_id=current_user.user_id)


@router.post(
    "/workspace/members",
    response_model=WorkspaceMemberItem,
    status_code=status.HTTP_201_CREATED,
    responses={422: {"model": StandardErrorResponse}},
)
def add_workspace_member(
    payload: WorkspaceMemberInviteRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Invite a teammate by email to collaborate on the store workspace."""
    return invite_workspace_member(db, user_id=current_user.user_id, payload=payload)


@router.delete(
    "/workspace/members/{member_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": StandardErrorResponse}},
)
def delete_workspace_member(
    member_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Remove a teammate from the store workspace."""
    remove_workspace_member(db, user_id=current_user.user_id, member_id=member_id)


@router.get("/actions", response_model=ActionCenterResponse)
def get_action_center(
    datasetId: Optional[str] = Query(None, description="Optional dataset scope override"),
    limit: int = Query(20, ge=1, le=50, description="Max customers per action queue"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Return rule-based customer action queues for outreach, retention, and win-back."""
    return build_action_center(
        db,
        user_id=current_user.user_id,
        dataset_id=datasetId,
        verified_email=current_user.verified_email,
        limit=limit,
    )
