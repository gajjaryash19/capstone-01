from typing import Literal, Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy import and_, select, func, or_, desc, asc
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
    page: int = Query(1, ge=1, le=100000, description="1-based page index"),
    pageSize: int = Query(10, ge=1, le=100, description="Records per page, max 100"),
    q: Optional[str] = Query(None, min_length=1, max_length=100, description="Search name, email, company, or customer_id"),
    segment: Optional[str] = Query(None, max_length=50, description="Filter by source-provided segment"),
    churnRisk: Optional[str] = Query(None, max_length=20, description="Filter by calculated churn risk"),
    country: Optional[str] = Query(None, max_length=100, description="Filter by country"),
    sort: Literal[
        "id", "name", "historicalRevenue", "totalOrders",
        "averageOrderValue", "lastPurchaseDate", "churnRisk", "predictedClv",
    ] = Query("predictedClv", description="Sort field name"),
    dir: Literal["asc", "desc"] = Query("desc", description="Sort direction"),
    db: Session = Depends(get_db),
):
    """
    Paginated, searchable, and filterable customer analytics directory.
    Combines identified customer master with latest metrics and 90-day predictions.
    """
    latest_metric_date = (
        select(func.max(CustomerMetric.snapshot_date))
        .where(CustomerMetric.customer_id == Customer.customer_id)
        .correlate(Customer)
        .scalar_subquery()
    )
    latest_model_run_id = (
        select(ModelRun.model_run_id)
        .order_by(ModelRun.cutoff_date.desc(), ModelRun.created_at.desc(), ModelRun.model_run_id.desc())
        .limit(1)
        .scalar_subquery()
    )

    query = (
        select(
            Customer,
            CustomerMetric,
            Prediction,
        )
        .outerjoin(
            CustomerMetric,
            and_(
                CustomerMetric.customer_id == Customer.customer_id,
                CustomerMetric.snapshot_date == latest_metric_date,
            ),
        )
        .outerjoin(
            Prediction,
            and_(
                Prediction.customer_id == Customer.customer_id,
                Prediction.model_run_id == latest_model_run_id,
            ),
        )
    )

    filters = []
    if q and q.strip():
        term = q.strip()
        filters.append(
            or_(
                Customer.customer_id.icontains(term, autoescape=True),
                Customer.name.icontains(term, autoescape=True),
                Customer.email.icontains(term, autoescape=True),
                Customer.company.icontains(term, autoescape=True),
            )
        )

    if segment and segment.lower() != "all":
        filters.append(func.lower(CustomerMetric.segment) == segment.strip().lower())

    if churnRisk and churnRisk.lower() != "all":
        filters.append(func.lower(CustomerMetric.churn_risk) == churnRisk.strip().lower())

    if country and country.lower() != "all":
        filters.append(func.lower(Customer.country) == country.strip().lower())

    query = query.where(*filters)
    count_subquery = query.with_only_columns(
        func.count(func.distinct(Customer.customer_id))
    ).order_by(None)
    total = db.scalar(count_subquery) or 0

    sort_column_map = {
        "id": Customer.customer_id,
        "name": Customer.name,
        "historicalRevenue": CustomerMetric.historical_revenue,
        "totalOrders": CustomerMetric.total_orders,
        "averageOrderValue": CustomerMetric.monetary_value,
        "lastPurchaseDate": CustomerMetric.last_purchase_date,
        "churnRisk": CustomerMetric.churn_risk,
        "predictedClv": Prediction.predicted_90d_revenue,
    }

    selected_col = sort_column_map[sort]
    order_func = asc if dir == "asc" else desc
    query = query.order_by(order_func(selected_col).nullslast(), asc(Customer.customer_id))

    offset = (page - 1) * pageSize
    query = query.offset(offset).limit(pageSize)

    results = db.execute(query).all()

    items: list[CustomerSummary] = []
    for cust, metric, pred in results:
        hist_rev = float(metric.historical_revenue) if metric and metric.historical_revenue is not None else None
        tot_orders = metric.total_orders if metric else None
        aov = float(metric.monetary_value) if metric and metric.monetary_value is not None else None
        pred_rev = float(pred.predicted_90d_revenue) if (pred and pred.predicted_90d_revenue is not None) else None
        churn_p = float(metric.churn_probability) if metric and metric.churn_probability is not None else None

        items.append(
            CustomerSummary(
                id=cust.customer_id,
                name=cust.name,
                email=cust.email,
                company=cust.company,
                country=cust.country,
                segment=metric.segment if metric else None,
                status=cust.status,
                predictedClv=round(pred_rev, 2) if pred_rev is not None else None,
                historicalRevenue=round(hist_rev, 2) if hist_rev is not None else None,
                totalOrders=tot_orders,
                averageOrderValue=round(aov, 2) if aov is not None else None,
                lastPurchaseDate=metric.last_purchase_date.isoformat() if metric and metric.last_purchase_date else None,
                joinedDate=cust.first_purchase_date.isoformat() if cust.first_purchase_date else None,
                churnRisk=metric.churn_risk if metric else None,
                churnProbability=round(churn_p, 4) if churn_p is not None else None,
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

    latest_model_run_id = (
        select(ModelRun.model_run_id)
        .order_by(ModelRun.cutoff_date.desc(), ModelRun.created_at.desc(), ModelRun.model_run_id.desc())
        .limit(1)
        .scalar_subquery()
    )
    pred_row = db.execute(
        select(Prediction, ModelRun)
        .join(ModelRun, Prediction.model_run_id == ModelRun.model_run_id)
        .where(
            Prediction.customer_id == customer_id,
            Prediction.model_run_id == latest_model_run_id,
        )
        .limit(1)
    ).first()

    pred, model_run = pred_row if pred_row else (None, None)

    rfm_details = None
    if metric:
        rfm_details = CustomerRfmMetrics(
            frequency=metric.frequency,
            recencyDays=metric.recency_days,
            monetaryValue=float(metric.monetary_value),
            historicalRevenue=float(metric.historical_revenue),
            snapshotDate=metric.snapshot_date.isoformat(),
            pActive=(
                float(metric.p_active)
                if metric.p_active is not None
                else (
                    round(1.0 - float(metric.churn_probability), 4)
                    if metric.churn_probability is not None
                    else None
                )
            ),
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

    hist_rev = float(metric.historical_revenue) if metric and metric.historical_revenue is not None else None
    tot_orders = metric.total_orders if metric else None
    aov = float(metric.monetary_value) if metric and metric.monetary_value is not None else None
    pred_rev = float(pred.predicted_90d_revenue) if (pred and pred.predicted_90d_revenue is not None) else None
    churn_p = float(metric.churn_probability) if metric and metric.churn_probability is not None else None

    return CustomerDetail(
        id=cust.customer_id,
        name=cust.name,
        email=cust.email,
        company=cust.company,
        country=cust.country,
        segment=metric.segment if metric else None,
        status=cust.status,
        predictedClv=round(pred_rev, 2) if pred_rev is not None else None,
        historicalRevenue=round(hist_rev, 2) if hist_rev is not None else None,
        totalOrders=tot_orders,
        averageOrderValue=round(aov, 2) if aov is not None else None,
        lastPurchaseDate=metric.last_purchase_date.isoformat() if metric and metric.last_purchase_date else None,
        joinedDate=cust.first_purchase_date.isoformat() if cust.first_purchase_date else None,
        churnRisk=metric.churn_risk if metric else None,
        churnProbability=round(churn_p, 4) if churn_p is not None else None,
        rfm=rfm_details,
        prediction=prediction_details,
    )
