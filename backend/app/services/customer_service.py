"""Customer directory and detail query service."""
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import and_, asc, desc, func, or_, select
from sqlalchemy.orm import Session

from backend.app.db.models import Customer, CustomerMetric, ModelRun, Prediction, SYSTEM_OWNER_ID
from backend.app.db.queries import (
    latest_customer_metric_date_subquery,
    latest_model_run_id_subquery,
    resolve_workspace_scope,
)
from backend.app.schemas.customer import (
    CustomerDetail,
    CustomerPredictionDetails,
    CustomerRfmMetrics,
    CustomerSummary,
)
from backend.app.schemas.pagination import PaginatedResponse


def _round_optional(value: Optional[object], digits: int) -> Optional[float]:
    return round(float(value), digits) if value is not None else None


def _build_customer_summary_fields(
    cust: Customer,
    metric: Optional[CustomerMetric],
    pred: Optional[Prediction],
) -> dict:
    """Map joined ORM entities into CustomerSummary field values."""
    return {
        "id": cust.customer_id,
        "name": cust.name,
        "email": cust.email,
        "company": cust.company,
        "country": cust.country,
        "segment": metric.segment if metric else None,
        "status": cust.status,
        "predictedClv": _round_optional(pred.predicted_90d_revenue if pred else None, 2),
        "historicalRevenue": _round_optional(metric.historical_revenue if metric else None, 2),
        "totalOrders": metric.total_orders if metric else None,
        "averageOrderValue": _round_optional(metric.monetary_value if metric else None, 2),
        "lastPurchaseDate": (
            metric.last_purchase_date.isoformat()
            if metric and metric.last_purchase_date
            else None
        ),
        "joinedDate": cust.first_purchase_date.isoformat() if cust.first_purchase_date else None,
        "churnRisk": metric.churn_risk if metric else None,
        "churnProbability": _round_optional(metric.churn_probability if metric else None, 4),
    }


def list_customers_paginated(
    db: Session,
    *,
    user_id: str = SYSTEM_OWNER_ID,
    page: int,
    page_size: int,
    q: Optional[str],
    segment: Optional[str],
    churn_risk: Optional[str],
    country: Optional[str],
    sort: str,
    direction: str,
) -> PaginatedResponse[CustomerSummary]:
    """Return a paginated, filtered, and sorted customer analytics directory scoped to the user's workspace."""
    owner_id, dataset_id = resolve_workspace_scope(db, user_id)
    latest_metric_date = latest_customer_metric_date_subquery(owner_id, dataset_id)
    latest_model_run_id = latest_model_run_id_subquery(owner_id, dataset_id)

    query = (
        select(Customer, CustomerMetric, Prediction)
        .outerjoin(
            CustomerMetric,
            and_(
                CustomerMetric.owner_id == Customer.owner_id,
                CustomerMetric.dataset_id == Customer.dataset_id,
                CustomerMetric.customer_id == Customer.customer_id,
                CustomerMetric.snapshot_date == latest_metric_date,
            ),
        )
        .outerjoin(
            Prediction,
            and_(
                Prediction.owner_id == Customer.owner_id,
                Prediction.dataset_id == Customer.dataset_id,
                Prediction.customer_id == Customer.customer_id,
                Prediction.model_run_id == latest_model_run_id,
            ),
        )
    )

    filters = [
        Customer.owner_id == owner_id,
        Customer.dataset_id == dataset_id,
    ]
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

    if churn_risk and churn_risk.lower() != "all":
        filters.append(func.lower(CustomerMetric.churn_risk) == churn_risk.strip().lower())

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
    order_func = asc if direction == "asc" else desc
    query = query.order_by(order_func(selected_col).nullslast(), asc(Customer.customer_id))

    offset = (page - 1) * page_size
    results = db.execute(query.offset(offset).limit(page_size)).all()

    items = [
        CustomerSummary(**_build_customer_summary_fields(cust, metric, pred))
        for cust, metric, pred in results
    ]
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    return PaginatedResponse[CustomerSummary](
        items=items,
        total=total,
        page=page,
        pageSize=page_size,
        totalPages=total_pages,
    )


def get_customer_detail_record(
    db: Session,
    customer_id: str,
    *,
    user_id: str = SYSTEM_OWNER_ID,
) -> CustomerDetail:
    """Retrieve full customer details, latest RFM metrics, and 90-day prediction for the user's workspace."""
    owner_id, dataset_id = resolve_workspace_scope(db, user_id)
    cust = db.scalar(
        select(Customer).where(
            Customer.owner_id == owner_id,
            Customer.dataset_id == dataset_id,
            Customer.customer_id == customer_id,
        )
    )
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

    metric = db.scalar(
        select(CustomerMetric)
        .where(
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
            CustomerMetric.customer_id == customer_id,
        )
        .order_by(CustomerMetric.snapshot_date.desc())
        .limit(1)
    )

    latest_model_run_id = latest_model_run_id_subquery(owner_id, dataset_id)
    pred_row = db.execute(
        select(Prediction, ModelRun)
        .join(
            ModelRun,
            and_(
                Prediction.owner_id == ModelRun.owner_id,
                Prediction.model_run_id == ModelRun.model_run_id,
            ),
        )
        .where(
            Prediction.owner_id == owner_id,
            Prediction.dataset_id == dataset_id,
            Prediction.customer_id == customer_id,
            Prediction.model_run_id == latest_model_run_id,
        )
        .limit(1)
    ).first()

    pred, model_run = pred_row if pred_row else (None, None)

    rfm_details = None
    if metric:
        p_active = (
            float(metric.p_active)
            if metric.p_active is not None
            else (
                round(1.0 - float(metric.churn_probability), 4)
                if metric.churn_probability is not None
                else None
            )
        )
        rfm_details = CustomerRfmMetrics(
            frequency=metric.frequency,
            recencyDays=metric.recency_days,
            monetaryValue=float(metric.monetary_value),
            historicalRevenue=float(metric.historical_revenue),
            snapshotDate=metric.snapshot_date.isoformat(),
            pActive=p_active,
        )

    prediction_details = None
    if pred and model_run:
        prediction_details = CustomerPredictionDetails(
            modelRunId=model_run.model_run_id,
            modelVersion=model_run.version,
            predicted90dRevenue=float(pred.predicted_90d_revenue or 0.0),
            predictedOrders=(
                float(pred.predicted_orders) if pred.predicted_orders is not None else None
            ),
            confidenceLow=(
                float(pred.confidence_low) if pred.confidence_low is not None else None
            ),
            confidenceHigh=(
                float(pred.confidence_high) if pred.confidence_high is not None else None
            ),
            cutoffDate=model_run.cutoff_date.isoformat(),
            horizonDays=model_run.horizon_days,
            generatedAt=(
                pred.generated_at.isoformat()
                if pred.generated_at
                else model_run.cutoff_date.isoformat()
            ),
        )

    return CustomerDetail(
        **_build_customer_summary_fields(cust, metric, pred),
        rfm=rfm_details,
        prediction=prediction_details,
    )
