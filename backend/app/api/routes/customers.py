from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy import select, func, or_, desc, asc
from sqlalchemy.orm import Session

from backend.app.db.session import get_db
from backend.app.db.models import Customer, CustomerMetric, Prediction, ModelRun
from backend.app.schemas.pagination import PaginatedResponse
from backend.app.schemas.customer import (
    CustomerSummary,
    CustomerDetail,
    CustomerRfmMetrics,
    CustomerPredictionDetails,
)
from backend.app.schemas.errors import StandardErrorResponse, ErrorDetail

router = APIRouter(tags=["Customers"])


@router.get("/customers", response_model=PaginatedResponse[CustomerSummary])
def list_customers(
    page: int = Query(1, ge=1, description="1-based page index"),
    pageSize: int = Query(10, ge=1, le=100, description="Records per page, max 100"),
    q: Optional[str] = Query(None, description="Search name, email, company, or customer_id"),
    segment: Optional[str] = Query(None, description="Filter by segment"),
    churnRisk: Optional[str] = Query(None, description="Filter by churn risk: low, moderate, high"),
    country: Optional[str] = Query(None, description="Filter by country"),
    sort: Optional[str] = Query("predictedClv", description="Sort field name"),
    dir: Optional[str] = Query("desc", description="Sort direction: asc or desc"),
    db: Session = Depends(get_db),
):
    """
    Paginated, searchable, and filterable customer analytics directory.
    Combines identified customer master with latest metrics and 90-day predictions.
    """
    # Base query joining Customer with their latest CustomerMetric and Prediction
    query = (
        select(
            Customer,
            CustomerMetric,
            Prediction,
        )
        .outerjoin(CustomerMetric, Customer.customer_id == CustomerMetric.customer_id)
        .outerjoin(Prediction, Customer.customer_id == Prediction.customer_id)
    )

    # 1. Search filter
    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.where(
            or_(
                Customer.customer_id.ilike(term),
                Customer.name.ilike(term),
                Customer.email.ilike(term),
                Customer.company.ilike(term),
            )
        )

    # 2. Attribute filters
    if segment and segment.lower() != "all":
        query = query.where(CustomerMetric.segment.ilike(segment.strip()))

    if churnRisk and churnRisk.lower() != "all":
        query = query.where(CustomerMetric.churn_risk.ilike(churnRisk.strip()))

    if country and country.lower() != "all":
        query = query.where(Customer.country.ilike(country.strip()))

    # Count total matching before pagination
    count_subquery = query.with_only_columns(func.count(Customer.customer_id)).order_by(None)
    total = db.scalar(count_subquery) or 0

    # 3. Sorting
    sort_column_map = {
        "id": Customer.customer_id,
        "name": Customer.name,
        "historicalrevenue": CustomerMetric.historical_revenue,
        "historicalRevenue": CustomerMetric.historical_revenue,
        "totalorders": CustomerMetric.total_orders,
        "totalOrders": CustomerMetric.total_orders,
        "averageordervalue": CustomerMetric.monetary_value,
        "averageOrderValue": CustomerMetric.monetary_value,
        "lastpurchasedate": CustomerMetric.last_purchase_date,
        "lastPurchaseDate": CustomerMetric.last_purchase_date,
        "churnrisk": CustomerMetric.churn_risk,
        "churnRisk": CustomerMetric.churn_risk,
        "predictedclv": Prediction.predicted_90d_revenue,
        "predictedClv": Prediction.predicted_90d_revenue,
    }

    selected_col = sort_column_map.get(sort or "predictedClv", Prediction.predicted_90d_revenue)
    order_func = asc if dir and dir.lower() == "asc" else desc
    query = query.order_by(order_func(selected_col).nullslast())

    # 4. Pagination
    offset = (page - 1) * pageSize
    query = query.offset(offset).limit(pageSize)

    results = db.execute(query).all()

    items: list[CustomerSummary] = []
    for cust, metric, pred in results:
        hist_rev = float(metric.historical_revenue or 0.0) if metric else 0.0
        tot_orders = metric.total_orders if metric else 0
        aov = float(metric.monetary_value or 0.0) if metric else 0.0
        pred_rev = float(pred.predicted_90d_revenue) if (pred and pred.predicted_90d_revenue is not None) else None
        churn_p = float(metric.churn_probability or 0.0) if metric else 0.0

        items.append(
            CustomerSummary(
                id=cust.customer_id,
                name=cust.name or f"Customer {cust.customer_id}",
                email=cust.email,
                company=cust.company,
                country=cust.country,
                segment=metric.segment if metric and metric.segment else "Standard",
                status=cust.status or "active",
                predictedClv=round(pred_rev, 2) if pred_rev is not None else None,
                historicalRevenue=round(hist_rev, 2),
                totalOrders=tot_orders,
                averageOrderValue=round(aov, 2),
                lastPurchaseDate=metric.last_purchase_date.isoformat() if metric and metric.last_purchase_date else None,
                joinedDate=cust.first_purchase_date.isoformat() if cust.first_purchase_date else None,
                churnRisk=metric.churn_risk if metric and metric.churn_risk else "low",
                churnProbability=round(churn_p, 4),
            )
        )

    total_pages = (total + pageSize - 1) // pageSize if total > 0 else 0

    return PaginatedResponse[CustomerSummary](
        items=items,
        total=total,
        page=page,
        pageSize=pageSize,
        totalPages=total_pages,
    )


@router.get(
    "/customers/{customer_id}",
    response_model=CustomerDetail,
    responses={404: {"model": StandardErrorResponse}},
)
def get_customer_detail(customer_id: str, db: Session = Depends(get_db)):
    """
    Retrieves full customer details, historical RFM metrics, and batch 90-day predictions.
    Returns structured 404 error if customer does not exist in database.
    """
    cust = db.scalar(select(Customer).where(Customer.customer_id == customer_id))
    if not cust:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "CUSTOMER_NOT_FOUND",
                    "message": f"Customer '{customer_id}' was not found in the database.",
                    "field": "customer_id",
                }
            },
        )

    # Latest metric
    metric = db.scalar(
        select(CustomerMetric)
        .where(CustomerMetric.customer_id == customer_id)
        .order_by(CustomerMetric.snapshot_date.desc())
        .limit(1)
    )

    # Latest prediction with model run metadata
    pred_row = db.execute(
        select(Prediction, ModelRun)
        .outerjoin(ModelRun, Prediction.model_run_id == ModelRun.model_run_id)
        .where(Prediction.customer_id == customer_id)
        .order_by(Prediction.generated_at.desc())
        .limit(1)
    ).first()

    pred, model_run = pred_row if pred_row else (None, None)

    rfm_details = None
    if metric:
        rfm_details = CustomerRfmMetrics(
            frequency=metric.frequency,
            recencyDays=metric.recency_days,
            monetaryValue=float(metric.monetary_value or 0.0),
            historicalRevenue=float(metric.historical_revenue or 0.0),
            snapshotDate=metric.snapshot_date.isoformat(),
            pActive=float(metric.p_active) if metric.p_active is not None else round(1.0 - float(metric.churn_probability or 0.0), 4),
        )

    prediction_details = None
    if pred and model_run:
        prediction_details = CustomerPredictionDetails(
            modelRunId=model_run.model_run_id,
            modelVersion=model_run.version,
            predicted90dRevenue=float(pred.predicted_90d_revenue or 0.0),
            predictedOrders=float(pred.predicted_orders) if pred.predicted_orders is not None else None,
            confidenceLow=float(pred.confidence_low) if pred.confidence_low is not None else None,
            confidenceHigh=float(pred.confidence_high) if pred.confidence_high is not None else None,
            cutoffDate=model_run.cutoff_date.isoformat(),
            horizonDays=model_run.horizon_days,
            generatedAt=pred.generated_at.isoformat() if pred.generated_at else model_run.cutoff_date.isoformat(),
        )

    hist_rev = float(metric.historical_revenue or 0.0) if metric else 0.0
    tot_orders = metric.total_orders if metric else 0
    aov = float(metric.monetary_value or 0.0) if metric else 0.0
    pred_rev = float(pred.predicted_90d_revenue) if (pred and pred.predicted_90d_revenue is not None) else None
    churn_p = float(metric.churn_probability or 0.0) if metric else 0.0

    return CustomerDetail(
        id=cust.customer_id,
        name=cust.name or f"Customer {cust.customer_id}",
        email=cust.email,
        company=cust.company,
        country=cust.country,
        segment=metric.segment if metric and metric.segment else "Standard",
        status=cust.status or "active",
        predictedClv=round(pred_rev, 2) if pred_rev is not None else None,
        historicalRevenue=round(hist_rev, 2),
        totalOrders=tot_orders,
        averageOrderValue=round(aov, 2),
        lastPurchaseDate=metric.last_purchase_date.isoformat() if metric and metric.last_purchase_date else None,
        joinedDate=cust.first_purchase_date.isoformat() if cust.first_purchase_date else None,
        churnRisk=metric.churn_risk if metric and metric.churn_risk else "low",
        churnProbability=round(churn_p, 4),
        rfm=rfm_details,
        prediction=prediction_details,
    )
