"""CSV upload preview, transaction cleaning, and persistence orchestration service."""
from __future__ import annotations

import csv
import io
import json
import re
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd
from sqlalchemy import func, insert, select
from sqlalchemy.orm import Session

from backend.app.db.models import (
    Customer,
    CustomerMetric,
    EvaluationMetric,
    ModelRun,
    Prediction,
    UploadJob,
    ValidationReport,
)
from backend.app.db.queries import ensure_workspace_and_dataset, iter_chunks, round_decimal
from backend.app.ml.clv_trainer import train_and_predict_clv
from backend.app.schemas.upload import (
    CsvColumnMapping,
    CsvPreviewResponse,
    DateFormatChoice,
    DecimalSeparatorChoice,
    SuggestedCsvMapping,
    ValidationReportResponse,
)
from backend.app.services.segmentation import classify_rfm_customer
from clv_core.cleaning import clean_csv_transactions, validate_csv_transactions

CENT = Decimal("0.01")
EVAL_PRECISION = Decimal("0.0001")

_ALIAS_MAP: Dict[str, Tuple[str, ...]] = {
    "customerId": (
        "customer_id",
        "customerid",
        "customer id",
        "cust_id",
        "client_id",
        "user_id",
        "userid",
        "account_id",
        "buyer_id",
    ),
    "invoiceDate": (
        "invoicedate",
        "invoice_date",
        "order_date",
        "orderdate",
        "transaction_date",
        "tx_date",
        "purchase_date",
        "purchased_at",
        "ordered_at",
        "paid_at",
        "created_at",
        "date",
        "timestamp",
    ),
    "invoiceId": (
        "invoice",
        "invoiceno",
        "invoice_no",
        "invoice_id",
        "order_id",
        "orderno",
        "order_no",
        "transaction_id",
        "tx_id",
        "receipt_id",
    ),
    "amountColumn": (
        "line_revenue",
        "total_amount",
        "order_total",
        "net_amount",
        "revenue",
        "amount",
        "total",
        "sales",
        "spend",
        "subtotal",
        "value",
    ),
    "quantityColumn": ("quantity", "qty", "units", "item_qty"),
    "unitPriceColumn": ("unit_price", "unitprice", "price", "item_price"),
    "countryColumn": ("country", "nation", "region", "market"),
    "customerNameColumn": ("customer_name", "name", "full_name", "account_name"),
    "customerEmailColumn": ("email", "customer_email", "e_mail"),
    "segmentColumn": ("segment", "customer_segment", "tier", "cohort"),
}


def _normalize_col_name(col: str) -> str:
    return re.sub(r"[\s\-]+", "_", col.strip().lower())


def _sniff_csv_delimiter(sample_text: str) -> Optional[str]:
    snippet = "\n".join(sample_text[:65536].splitlines()[:20])
    if not snippet.strip():
        return None
    try:
        dialect = csv.Sniffer().sniff(snippet, delimiters=",\t;|")
        return dialect.delimiter
    except csv.Error:
        return None


def _count_csv_data_rows(cleaned_text: str) -> int:
    reader = csv.reader(io.StringIO(cleaned_text))
    total_non_empty = 0
    for row in reader:
        if row:
            total_non_empty += 1
    return max(0, total_non_empty - 1)


def _read_csv_dataframe(
    csv_text: str,
    *,
    nrows: Optional[int] = None,
    usecols: Optional[List[str]] = None,
) -> pd.DataFrame:
    cleaned_text = csv_text.lstrip("\ufeff")
    if not cleaned_text.strip():
        raise ValueError("Uploaded CSV file is empty.")

    delim = _sniff_csv_delimiter(cleaned_text)
    df: Optional[pd.DataFrame] = None
    if delim is not None:
        try:
            df = pd.read_csv(
                io.StringIO(cleaned_text),
                sep=delim,
                engine="c",
                nrows=nrows,
                usecols=usecols,
                dtype=str,
                keep_default_na=True,
            )
        except Exception:
            df = None

    if df is None:
        try:
            df = pd.read_csv(
                io.StringIO(cleaned_text),
                sep=None,
                engine="python",
                nrows=nrows,
                usecols=usecols,
                dtype=str,
                keep_default_na=True,
            )
        except Exception:
            df = pd.read_csv(
                io.StringIO(cleaned_text),
                nrows=nrows,
                usecols=usecols,
                dtype=str,
                keep_default_na=True,
            )

    df.columns = [str(col).strip() for col in df.columns]
    if len(df.columns) == 0:
        raise ValueError("Uploaded CSV does not contain any column headers.")
    return df


def suggest_column_mapping(columns: List[str]) -> SuggestedCsvMapping:
    """Infer likely column mappings from CSV header names."""
    normalized_lookup: Dict[str, str] = {}
    for col in columns:
        norm = _normalize_col_name(col)
        if norm not in normalized_lookup:
            normalized_lookup[norm] = col

    def find_match(aliases: Tuple[str, ...]) -> Optional[str]:
        for alias in aliases:
            if alias in normalized_lookup:
                return normalized_lookup[alias]
        for alias in aliases:
            for norm, orig in normalized_lookup.items():
                if alias in norm:
                    return orig
        return None

    customer_id = find_match(_ALIAS_MAP["customerId"])
    invoice_date = find_match(_ALIAS_MAP["invoiceDate"])
    invoice_id = find_match(_ALIAS_MAP["invoiceId"])
    amount_col = find_match(_ALIAS_MAP["amountColumn"])
    quantity_col = find_match(_ALIAS_MAP["quantityColumn"])
    unit_price_col = find_match(_ALIAS_MAP["unitPriceColumn"])

    if quantity_col and unit_price_col and not amount_col:
        amount_mode = "quantity_x_price"
    elif quantity_col and unit_price_col and _normalize_col_name(unit_price_col) in {
        "price",
        "unitprice",
        "unit_price",
    }:
        amount_mode = "quantity_x_price"
    else:
        amount_mode = "line_total"

    return SuggestedCsvMapping(
        customerId=customer_id,
        invoiceDate=invoice_date,
        invoiceId=invoice_id,
        amountMode=amount_mode,
        amountColumn=amount_col,
        quantityColumn=quantity_col,
        unitPriceColumn=unit_price_col,
        countryColumn=find_match(_ALIAS_MAP["countryColumn"]),
        customerNameColumn=find_match(_ALIAS_MAP["customerNameColumn"]),
        customerEmailColumn=find_match(_ALIAS_MAP["customerEmailColumn"]),
        segmentColumn=find_match(_ALIAS_MAP["segmentColumn"]),
    )


def preview_csv(
    filename: str,
    csv_text: str,
    *,
    mapping: Optional[CsvColumnMapping] = None,
    date_format: DateFormatChoice = "auto",
    decimal_separator: DecimalSeparatorChoice = ".",
    horizon_days: int = 90,
) -> CsvPreviewResponse:
    """Parse an uploaded CSV sample, suggest mappings, and build a pre-training validation report."""
    cleaned_text = csv_text.lstrip("\ufeff")
    if not cleaned_text.strip():
        raise ValueError("Uploaded CSV file is empty.")

    sample_df = _read_csv_dataframe(cleaned_text, nrows=5)
    columns = list(sample_df.columns)
    sample_rows: List[Dict[str, Optional[str]]] = [
        {str(k): (None if pd.isna(v) else str(v)) for k, v in row.items()}
        for row in sample_df.to_dict(orient="records")
    ]
    total_rows = _count_csv_data_rows(cleaned_text)
    suggested = suggest_column_mapping(columns)

    effective_mapping = mapping
    if (
        effective_mapping is None
        and suggested.customerId
        and suggested.invoiceDate
        and (
            (suggested.amountMode == "line_total" and suggested.amountColumn)
            or (
                suggested.amountMode == "quantity_x_price"
                and suggested.quantityColumn
                and suggested.unitPriceColumn
            )
        )
    ):
        effective_mapping = CsvColumnMapping(
            customerId=suggested.customerId,
            invoiceDate=suggested.invoiceDate,
            invoiceId=suggested.invoiceId,
            amountMode=suggested.amountMode,
            amountColumn=suggested.amountColumn,
            quantityColumn=suggested.quantityColumn,
            unitPriceColumn=suggested.unitPriceColumn,
            countryColumn=suggested.countryColumn,
            customerNameColumn=suggested.customerNameColumn,
            customerEmailColumn=suggested.customerEmailColumn,
            segmentColumn=suggested.segmentColumn,
        )

    validation_report: Optional[ValidationReportResponse] = None
    if effective_mapping is not None and total_rows > 0:
        full_df = _read_csv_dataframe(cleaned_text)
        report_dict = validate_csv_transactions(
            full_df,
            effective_mapping,
            date_format=date_format,
            decimal_separator=decimal_separator,
            horizon_days=horizon_days,
        )
        validation_report = ValidationReportResponse(**report_dict)

    return CsvPreviewResponse(
        filename=filename,
        columns=columns,
        totalRows=total_rows,
        sampleRows=sample_rows,
        suggestedMapping=suggested,
        validationReport=validation_report,
    )


def _clean_transactions(
    df_raw: pd.DataFrame,
    mapping: CsvColumnMapping,
    *,
    date_format: DateFormatChoice = "auto",
    decimal_separator: DecimalSeparatorChoice = ".",
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    return clean_csv_transactions(
        df_raw,
        mapping,
        date_format=date_format,
        decimal_separator=decimal_separator,
    )


def process_csv_upload_job(
    db: Session,
    job_id: str,
    csv_text: str,
    mapping: CsvColumnMapping,
    currency: str,
    horizon_days: int,
    *,
    date_format: DateFormatChoice = "auto",
    decimal_separator: DecimalSeparatorChoice = ".",
    dataset_name: Optional[str] = None,
) -> None:
    """Execute validation, cleaning, dynamic modeling, RFM scoring, and tenant-scoped persistence."""
    job = db.get(UploadJob, job_id)
    if not job:
        return

    try:
        job.status = "processing"
        job.stage = "cleaning"
        db.commit()

        df_raw = _read_csv_dataframe(csv_text)
        validation_report = validate_csv_transactions(
            df_raw,
            mapping,
            date_format=date_format,
            decimal_separator=decimal_separator,
            horizon_days=horizon_days,
        )
        if validation_report["verdict"] == "fail":
            failed_msgs = "; ".join(
                c["message"] for c in validation_report["checks"] if c["status"] == "fail"
            )
            raise ValueError(failed_msgs or "CSV validation failed before training.")

        clean, notes = _clean_transactions(
            df_raw,
            mapping,
            date_format=date_format,
            decimal_separator=decimal_separator,
        )
        job.raw_rows = notes["raw_rows"]
        job.clean_rows = notes["clean_rows"]
        job.stage = "modeling"
        db.commit()

        snap, pred_series, eval_records, model_meta = train_and_predict_clv(clean, horizon_days)

        job.stage = "scoring"
        db.commit()

        profile_df = (
            clean.sort_values("invoice_date")
            .groupby("customer_id", as_index=True)
            .agg(
                country=("country", "last"),
                name=("name", "last"),
                email=("email", "last"),
                source_segment=("source_segment", "last"),
            )
        )

        owner_id = job.owner_id
        dataset_id = job.job_id
        cutoff_date = model_meta["cutoff_date"]
        model_run_id = f"csv_{job_id[:8]}_{cutoff_date.isoformat()}"
        eval_summary = {
            "evaluation_mode": model_meta["evaluation_mode"],
            "span_days": model_meta["span_days"],
            "notes": notes,
        }

        latest_created_at = db.scalar(
            select(func.max(ModelRun.created_at)).where(ModelRun.owner_id == owner_id)
        )
        run_created_at = datetime.now(timezone.utc)
        if latest_created_at is not None:
            if latest_created_at.tzinfo is None:
                latest_created_at = latest_created_at.replace(tzinfo=timezone.utc)
            if run_created_at <= latest_created_at:
                run_created_at = latest_created_at + timedelta(microseconds=1)

        snap_profile = snap.merge(
            profile_df.reset_index(),
            on="customer_id",
            how="left",
        )
        pred_map = pred_series.to_dict()

        customer_rows: List[Dict[str, Any]] = []
        metric_rows: List[Dict[str, Any]] = []
        prediction_rows: List[Dict[str, Any]] = []

        for row in snap_profile.itertuples(index=False):
            cid = str(row.customer_id)
            country = None if pd.isna(row.country) else str(row.country)
            cname = None if pd.isna(row.name) else str(row.name)
            cemail = None if pd.isna(row.email) else str(row.email)
            src_seg = None if pd.isna(row.source_segment) else str(row.source_segment)

            first_purchase = pd.Timestamp(row.first_purchase_date).date()
            last_purchase = pd.Timestamp(row.last_purchase_date).date()
            recency_days = int(row.recency_days)
            frequency = int(row.frequency)
            hist_rev = round_decimal(row.net_revenue, CENT)
            aov = round_decimal(row.avg_order_value, CENT)

            classification = classify_rfm_customer(
                recency_days=recency_days,
                frequency=frequency,
                historical_revenue=hist_rev,
            )

            customer_rows.append(
                {
                    "owner_id": owner_id,
                    "dataset_id": dataset_id,
                    "customer_id": cid,
                    "country": country,
                    "name": cname,
                    "email": cemail,
                    "first_purchase_date": first_purchase,
                }
            )
            metric_rows.append(
                {
                    "owner_id": owner_id,
                    "dataset_id": dataset_id,
                    "customer_id": cid,
                    "snapshot_date": cutoff_date,
                    "frequency": frequency,
                    "recency_days": recency_days,
                    "monetary_value": aov,
                    "historical_revenue": hist_rev,
                    "total_orders": frequency,
                    "last_purchase_date": last_purchase,
                    "segment": src_seg or classification.segment,
                    "churn_risk": classification.churn_risk,
                    "churn_probability": classification.churn_probability,
                    "p_active": classification.p_active,
                }
            )
            pred_val = float(pred_map.get(cid, 0.0))
            prediction_rows.append(
                {
                    "owner_id": owner_id,
                    "dataset_id": dataset_id,
                    "customer_id": cid,
                    "model_run_id": model_run_id,
                    "predicted_90d_revenue": round_decimal(pred_val, CENT),
                }
            )

        model_run = ModelRun(
            owner_id=owner_id,
            dataset_id=dataset_id,
            model_run_id=model_run_id,
            model_name=model_meta["model_name"],
            version="user-csv-v1",
            cutoff_date=cutoff_date,
            horizon_days=horizon_days,
            data_source_version=f"csv:{job.filename[:80]}",
            policy_version="dynamic-csv-v1",
            policy_status="user_uploaded",
            currency=currency.upper(),
            training_cohort_size=model_meta["training_cohort_size"],
            status="completed",
            evaluation_summary=json.dumps(eval_summary),
            created_at=run_created_at,
        )

        eval_rows = [
            {
                "owner_id": owner_id,
                "model_run_id": model_run_id,
                "split_name": rec["split_name"],
                "metric_name": rec["metric_name"],
                "metric_value": round_decimal(rec["metric_value"], EVAL_PRECISION),
                "sample_count": rec["sample_count"],
                "is_baseline": rec["is_baseline"],
            }
            for rec in eval_records
        ]

        job.stage = "persisting"
        ensure_workspace_and_dataset(
            db,
            owner_id=owner_id,
            dataset_id=dataset_id,
            name=(dataset_name.strip() if dataset_name else job.filename),
            source_filename=job.filename,
            currency=currency.upper(),
            horizon_days=horizon_days,
            date_min=date.fromisoformat(notes["date_min"]),
            date_max=date.fromisoformat(notes["date_max"]),
            dataset_status="ready",
        )
        db.add(model_run)
        db.add(
            ValidationReport(
                report_id=f"vr_{job_id[:24]}",
                owner_id=owner_id,
                dataset_id=dataset_id,
                job_id=job.job_id,
                verdict=validation_report["verdict"],
                checks_json=json.dumps(validation_report),
            )
        )
        for chunk in iter_chunks(customer_rows):
            db.execute(insert(Customer), chunk)
        db.flush()

        for model_cls, rows in (
            (CustomerMetric, metric_rows),
            (Prediction, prediction_rows),
            (EvaluationMetric, eval_rows),
        ):
            for chunk in iter_chunks(rows):
                db.execute(insert(model_cls), chunk)

        job.status = "completed"
        job.stage = "completed"
        job.dataset_id = dataset_id
        job.customers_processed = len(customer_rows)
        job.model_run_id = model_run_id
        job.cutoff_date = cutoff_date
        job.evaluation_mode = model_meta["evaluation_mode"]
        job.summary_notes = json.dumps(notes)
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
    except Exception as exc:
        db.rollback()
        failed_job = db.get(UploadJob, job_id)
        if failed_job:
            failed_job.status = "failed"
            failed_job.stage = "failed"
            failed_job.error_message = str(exc)[:500]
            failed_job.completed_at = datetime.now(timezone.utc)
            db.commit()


def create_upload_job(
    db: Session,
    *,
    owner_id: str,
    filename: str,
    currency: str,
    horizon_days: int,
) -> UploadJob:
    """Persist a queued UploadJob row and return it."""
    job_id = uuid.uuid4().hex
    job = UploadJob(
        job_id=job_id,
        owner_id=owner_id,
        dataset_id=job_id,
        filename=filename[:255],
        status="queued",
        stage="queued",
        currency=currency.upper(),
        horizon_days=horizon_days,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job
