"""Thin route handlers for customer analytics directory and profile endpoints."""
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.api.deps import get_tenant_db
from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.schemas.customer import CustomerDetail, CustomerSummary
from backend.app.schemas.errors import StandardErrorResponse
from backend.app.schemas.pagination import PaginatedResponse
from backend.app.services.customer_service import (
    get_customer_detail_record,
    list_customers_paginated,
)

router = APIRouter(tags=["Customers"])


@router.get("/customers", response_model=PaginatedResponse[CustomerSummary])
def list_customers(
    page: int = Query(1, ge=1, le=100000, description="1-based page index"),
    pageSize: int = Query(10, ge=1, le=100, description="Records per page, max 100"),
    q: Optional[str] = Query(
        None,
        min_length=1,
        max_length=100,
        description="Search name, email, company, or customer_id",
    ),
    segment: Optional[str] = Query(None, max_length=50, description="Filter by source-provided segment"),
    churnRisk: Optional[str] = Query(None, max_length=20, description="Filter by calculated churn risk"),
    country: Optional[str] = Query(None, max_length=100, description="Filter by country"),
    datasetId: Optional[str] = Query(None, description="Optional dataset scope override"),
    sort: Literal[
        "id",
        "name",
        "historicalRevenue",
        "totalOrders",
        "averageOrderValue",
        "lastPurchaseDate",
        "churnRisk",
        "predictedClv",
    ] = Query("predictedClv", description="Sort field name"),
    dir: Literal["asc", "desc"] = Query("desc", description="Sort direction"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Paginated, searchable, and filterable customer analytics directory."""
    return list_customers_paginated(
        db,
        page=page,
        page_size=pageSize,
        q=q,
        segment=segment,
        churn_risk=churnRisk,
        country=country,
        sort=sort,
        direction=dir,
        user_id=current_user.user_id,
        dataset_id=datasetId,
        verified_email=current_user.verified_email,
    )


@router.get(
    "/customers/{customer_id}",
    response_model=CustomerDetail,
    responses={404: {"model": StandardErrorResponse}},
)
def get_customer_detail(
    customer_id: str,
    datasetId: Optional[str] = Query(None, description="Optional dataset scope override"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Retrieve full customer details, historical RFM metrics, and batch 90-day predictions."""
    return get_customer_detail_record(
        db,
        customer_id,
        user_id=current_user.user_id,
        dataset_id=datasetId,
        verified_email=current_user.verified_email,
    )
