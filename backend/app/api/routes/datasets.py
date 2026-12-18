"""Thin route handlers for dataset workspace management and Action Center endpoints."""
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.db.session import get_db
from backend.app.schemas.datasets import (
    ActionCenterResponse,
    DatasetListResponse,
    DatasetUpdateRequest,
    WorkspaceDatasetItem,
)
from backend.app.schemas.errors import StandardErrorResponse
from backend.app.services.dataset_service import (
    build_action_center,
    delete_user_dataset,
    list_user_datasets,
    update_user_dataset,
)

router = APIRouter(tags=["Datasets & Actions"])


@router.get("/datasets", response_model=DatasetListResponse)
def list_datasets(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List user-owned datasets plus the shared demo baseline."""
    return list_user_datasets(db, user_id=current_user.user_id)


@router.patch(
    "/datasets/{dataset_id}",
    response_model=WorkspaceDatasetItem,
    responses={403: {"model": StandardErrorResponse}, 404: {"model": StandardErrorResponse}},
)
def update_dataset(
    dataset_id: str,
    payload: DatasetUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update name, currency, or horizon on a user-owned dataset."""
    return update_user_dataset(
        db,
        user_id=current_user.user_id,
        dataset_id=dataset_id,
        payload=payload,
    )


@router.delete(
    "/datasets/{dataset_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={403: {"model": StandardErrorResponse}, 404: {"model": StandardErrorResponse}},
)
def delete_dataset(
    dataset_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a user-owned dataset and all derived analytics records."""
    delete_user_dataset(db, user_id=current_user.user_id, dataset_id=dataset_id)


@router.get("/actions", response_model=ActionCenterResponse)
def get_action_center(
    datasetId: Optional[str] = Query(None, description="Optional dataset scope override"),
    limit: int = Query(20, ge=1, le=50, description="Max customers per action queue"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return rule-based customer action queues for outreach, retention, and win-back."""
    return build_action_center(
        db,
        user_id=current_user.user_id,
        dataset_id=datasetId,
        limit=limit,
    )
