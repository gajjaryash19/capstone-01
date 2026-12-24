"""Customer directory and detail query service."""
import csv
import io
import json
from typing import Any, Optional

from fastapi import HTTPException, status
from sqlalchemy import and_, asc, case, desc, false, func, or_, select
from sqlalchemy.orm import Session

from backend.app.db.models import Customer, CustomerMetric, Prediction, SYSTEM_OWNER_ID
from backend.app.db.queries import (
    latest_customer_metric_date_subquery,
    resolve_workspace_with_run,
)
from backend.app.schemas.customer import (
    CustomerDetail,
    CustomerPredictionDetails,
    CustomerRfmMetrics,
    CustomerSummary,
    ForecastDriverItem,
)
from backend.app.schemas.pagination import PaginatedResponse


_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def sanitize_csv_cell(value: Any) -> str:
    """Neutralize spreadsheet formula injection characters (=, +, -, @, tab, CR)."""
    if value is None:
        return ""
    text = str(value)
    if text.startswith(("\t", "\r", "\n")) or text.lstrip().startswith(_FORMULA_PREFIXES):
        return "'" + text
    return text


def _round_optional(value: Optional[object], digits: int) -> Optional[float]:
    return round(float(value), digits) if value is not None else None


def _build_customer_summary_fields(
    cust: Any,
    metric: Any = None,
    pred: Any = None,
) -> dict:
    """Map joined ORM entities or projected SQL rows into CustomerSummary field values."""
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
        "insufficientHistory": bool(getattr(pred, "insufficient_history", False)) if pred else False,
    }


def list_customers_paginated(
    db: Session,
    *,
    user_id: str = SYSTEM_OWNER_ID,
    dataset_id: Optional[str] = None,
    verified_email: Optional[str] = None,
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
    owner_id, dataset_id, latest_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
    )
    latest_metric_date = latest_customer_metric_date_subquery(owner_id, dataset_id)

    pred_join_cond = (
        and_(
            Prediction.owner_id == Customer.owner_id,
            Prediction.dataset_id == Customer.dataset_id,
            Prediction.customer_id == Customer.customer_id,
            Prediction.model_run_id == latest_run.model_run_id,
        )
        if latest_run is not None
        else false()
    )

    query = (
        select(
            Customer.customer_id,
            Customer.name,
            Customer.email,
            Customer.company,
            Customer.country,
            Customer.status,
            Customer.first_purchase_date,
            CustomerMetric.segment,
            CustomerMetric.historical_revenue,
            CustomerMetric.total_orders,
            CustomerMetric.monetary_value,
            CustomerMetric.last_purchase_date,
            CustomerMetric.churn_risk,
            CustomerMetric.churn_probability,
            Prediction.predicted_90d_revenue,
            Prediction.insufficient_history,
            func.count().over().label("_total_count"),
        )
        .outerjoin(
            CustomerMetric,
            and_(
                CustomerMetric.owner_id == Customer.owner_id,
                CustomerMetric.dataset_id == Customer.dataset_id,
                CustomerMetric.customer_id == Customer.customer_id,
                CustomerMetric.snapshot_date == latest_metric_date,
            ),
        )
        .outerjoin(Prediction, pred_join_cond)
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

    risk_rank_expr = case(
        (func.lower(CustomerMetric.churn_risk) == "high", 3),
        (func.lower(CustomerMetric.churn_risk) == "moderate", 2),
        (func.lower(CustomerMetric.churn_risk) == "low", 1),
        else_=None,
    )
    sort_column_map = {
        "id": Customer.customer_id,
        "name": Customer.name,
        "historicalRevenue": CustomerMetric.historical_revenue,
        "totalOrders": CustomerMetric.total_orders,
        "averageOrderValue": CustomerMetric.monetary_value,
        "lastPurchaseDate": CustomerMetric.last_purchase_date,
        "churnRisk": risk_rank_expr,
        "predictedClv": Prediction.predicted_90d_revenue,
    }

    selected_col = sort_column_map[sort]
    order_func = asc if direction == "asc" else desc
    ordered_query = query.order_by(order_func(selected_col).nullslast(), asc(Customer.customer_id))

    offset = (page - 1) * page_size
    results = db.execute(ordered_query.offset(offset).limit(page_size)).all()

    if results:
        total = int(results[0]._total_count)
    elif page == 1:
        total = 0
    else:
        count_subquery = (
            select(func.count(func.distinct(Customer.customer_id)))
            .select_from(Customer)
            .outerjoin(
                CustomerMetric,
                and_(
                    CustomerMetric.owner_id == Customer.owner_id,
                    CustomerMetric.dataset_id == Customer.dataset_id,
                    CustomerMetric.customer_id == Customer.customer_id,
                    CustomerMetric.snapshot_date == latest_metric_date,
                ),
            )
            .where(*filters)
        )
        total = db.scalar(count_subquery) or 0

    items = [CustomerSummary(**_build_customer_summary_fields(row, row, row)) for row in results]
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
    dataset_id: Optional[str] = None,
    verified_email: Optional[str] = None,
) -> CustomerDetail:
    """Retrieve full customer details, latest RFM metrics, and 90-day prediction for the user's workspace."""
    owner_id, dataset_id, model_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
    )

    latest_metric_for_customer = (
        select(func.max(CustomerMetric.snapshot_date))
        .where(
            CustomerMetric.owner_id == owner_id,
            CustomerMetric.dataset_id == dataset_id,
            CustomerMetric.customer_id == customer_id,
        )
        .scalar_subquery()
    )
    pred_join_cond = (
        and_(
            Prediction.owner_id == Customer.owner_id,
            Prediction.dataset_id == Customer.dataset_id,
            Prediction.customer_id == Customer.customer_id,
            Prediction.model_run_id == model_run.model_run_id,
        )
        if model_run is not None
        else false()
    )

    row = db.execute(
        select(Customer, CustomerMetric, Prediction)
        .outerjoin(
            CustomerMetric,
            and_(
                CustomerMetric.owner_id == Customer.owner_id,
                CustomerMetric.dataset_id == Customer.dataset_id,
                CustomerMetric.customer_id == Customer.customer_id,
                CustomerMetric.snapshot_date == latest_metric_for_customer,
            ),
        )
        .outerjoin(Prediction, pred_join_cond)
        .where(
            Customer.owner_id == owner_id,
            Customer.dataset_id == dataset_id,
            Customer.customer_id == customer_id,
        )
        .limit(1)
    ).first()

    if not row:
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

    cust, metric, pred = row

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
        parsed_drivers: list[ForecastDriverItem] = []
        if getattr(pred, "drivers_json", None):
            try:
                raw_drivers = json.loads(pred.drivers_json)
                if isinstance(raw_drivers, list):
                    parsed_drivers = [ForecastDriverItem(**item) for item in raw_drivers]
            except Exception:
                parsed_drivers = []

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
            drivers=parsed_drivers,
            insufficientHistory=bool(getattr(pred, "insufficient_history", False)),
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


def export_dataset_customers_csv(
    db: Session,
    *,
    user_id: str,
    dataset_id: str,
    verified_email: Optional[str] = None,
    segment: Optional[str] = None,
    churn_risk: Optional[str] = None,
) -> tuple[str, str]:
    """Build a formula-safe CSV export of all customers in a dataset."""
    owner_id, resolved_dataset_id, latest_run = resolve_workspace_with_run(
        db,
        user_id,
        dataset_id=dataset_id,
        verified_email=verified_email,
    )
    latest_metric_date = latest_customer_metric_date_subquery(owner_id, resolved_dataset_id)
    currency = latest_run.currency if latest_run else "GBP"

    pred_join_cond = (
        and_(
            Prediction.owner_id == Customer.owner_id,
            Prediction.dataset_id == Customer.dataset_id,
            Prediction.customer_id == Customer.customer_id,
            Prediction.model_run_id == latest_run.model_run_id,
        )
        if latest_run is not None
        else false()
    )

    stmt = (
        select(
            Customer.customer_id,
            Customer.name,
            Customer.email,
            Customer.country,
            CustomerMetric.segment,
            CustomerMetric.churn_risk,
            CustomerMetric.recency_days,
            CustomerMetric.total_orders,
            CustomerMetric.monetary_value,
            CustomerMetric.historical_revenue,
            Prediction.predicted_90d_revenue,
            Prediction.confidence_low,
            Prediction.confidence_high,
            Prediction.insufficient_history,
        )
        .outerjoin(
            CustomerMetric,
            and_(
                CustomerMetric.owner_id == Customer.owner_id,
                CustomerMetric.dataset_id == Customer.dataset_id,
                CustomerMetric.customer_id == Customer.customer_id,
                CustomerMetric.snapshot_date == latest_metric_date,
            ),
        )
        .outerjoin(Prediction, pred_join_cond)
        .where(
            Customer.owner_id == owner_id,
            Customer.dataset_id == resolved_dataset_id,
        )
    )
    if segment and segment.lower() != "all":
        stmt = stmt.where(func.lower(CustomerMetric.segment) == segment.strip().lower())
    if churn_risk and churn_risk.lower() != "all":
        stmt = stmt.where(func.lower(CustomerMetric.churn_risk) == churn_risk.strip().lower())

    stmt = stmt.order_by(desc(Prediction.predicted_90d_revenue).nullslast(), asc(Customer.customer_id))
    rows = db.execute(stmt).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Customer ID",
            "Name",
            "Email",
            "Country",
            "Segment",
            "Risk Tier (Rule-Based)",
            "Recency (Days)",
            "Total Orders",
            f"Average Order Value ({currency})",
            f"Historical Net Revenue ({currency})",
            f"Predicted 90d Revenue ({currency})",
            f"Forecast Low ({currency})",
            f"Forecast High ({currency})",
            "Limited History",
        ]
    )
    for row in rows:
        writer.writerow(
            [
                sanitize_csv_cell(row.customer_id),
                sanitize_csv_cell(row.name),
                sanitize_csv_cell(row.email),
                sanitize_csv_cell(row.country),
                sanitize_csv_cell(row.segment),
                sanitize_csv_cell(row.churn_risk),
                row.recency_days if row.recency_days is not None else "",
                row.total_orders if row.total_orders is not None else "",
                f"{float(row.monetary_value):.2f}" if row.monetary_value is not None else "",
                f"{float(row.historical_revenue):.2f}" if row.historical_revenue is not None else "",
                f"{float(row.predicted_90d_revenue):.2f}" if row.predicted_90d_revenue is not None else "",
                f"{float(row.confidence_low):.2f}" if row.confidence_low is not None else "",
                f"{float(row.confidence_high):.2f}" if row.confidence_high is not None else "",
                "yes" if row.insufficient_history else "no",
            ]
        )

    safe_ds = "".join(ch for ch in resolved_dataset_id if ch.isalnum() or ch in {"-", "_"}) or "dataset"
    return buf.getvalue(), f"vyora_{safe_ds}_customers.csv"
