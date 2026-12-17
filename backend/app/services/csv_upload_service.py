"""CSV upload preview, transaction cleaning, and persistence orchestration service."""
from __future__ import annotations

import csv
import io
import json
import re
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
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
)
from backend.app.ml.clv_trainer import train_and_predict_clv
from backend.app.schemas.upload import (
    CsvColumnMapping,
    CsvPreviewResponse,
    SuggestedCsvMapping,
)
from backend.app.services.segmentation import classify_rfm_customer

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


def preview_csv(filename: str, csv_text: str) -> CsvPreviewResponse:
    """Parse an uploaded CSV sample and return columns, sample rows, and suggested mappings."""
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

    return CsvPreviewResponse(
        filename=filename,
        columns=columns,
        totalRows=total_rows,
        sampleRows=sample_rows,
        suggestedMapping=suggest_column_mapping(columns),
    )


def _parse_numeric_series(series: pd.Series) -> pd.Series:
    cleaned = (
        series.astype(str)
        .str.strip()
        .str.replace(r"[,£$€¥₹\s]", "", regex=True)
        .replace({"": np.nan, "nan": np.nan, "None": np.nan, "null": np.nan, "N/A": np.nan})
    )
    return pd.to_numeric(cleaned, errors="coerce")


def _clean_transactions(
    df_raw: pd.DataFrame,
    mapping: CsvColumnMapping,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    required_cols = [mapping.customerId, mapping.invoiceDate]
    if mapping.amountMode == "line_total":
        if not mapping.amountColumn:
            raise ValueError("Please map an Amount / Total column for line_total mode.")
        required_cols.append(mapping.amountColumn)
    else:
        if not mapping.quantityColumn or not mapping.unitPriceColumn:
            raise ValueError("Please map both Quantity and Unit Price columns.")
        required_cols.extend([mapping.quantityColumn, mapping.unitPriceColumn])

    for optional_col in (
        mapping.invoiceId,
        mapping.countryColumn,
        mapping.customerNameColumn,
        mapping.customerEmailColumn,
        mapping.segmentColumn,
    ):
        if optional_col:
            required_cols.append(optional_col)

    missing_cols = [col for col in required_cols if col not in df_raw.columns]
    if missing_cols:
        raise ValueError(f"Mapped columns not found in CSV: {', '.join(missing_cols)}")

    raw_count = int(len(df_raw))
    if raw_count == 0:
        raise ValueError("Uploaded CSV contains headers but zero data rows.")

    work = pd.DataFrame(index=df_raw.index)
    cust_series = df_raw[mapping.customerId].astype(str).str.strip()
    cust_series = cust_series.where(
        df_raw[mapping.customerId].notna()
        & (cust_series != "")
        & (cust_series.str.lower() != "nan")
    )
    cust_series = cust_series.str.replace(r"^(\d+)\.0$", r"\1", regex=True).str.slice(0, 64)
    work["customer_id"] = cust_series

    work["invoice_date"] = pd.to_datetime(df_raw[mapping.invoiceDate], errors="coerce")
    if work["invoice_date"].dt.tz is not None:
        work["invoice_date"] = work["invoice_date"].dt.tz_localize(None)

    if mapping.amountMode == "line_total":
        work["line_revenue"] = _parse_numeric_series(df_raw[mapping.amountColumn])
    else:
        qty = _parse_numeric_series(df_raw[mapping.quantityColumn])
        unit_price = _parse_numeric_series(df_raw[mapping.unitPriceColumn])
        work["line_revenue"] = qty * unit_price

    if mapping.invoiceId:
        inv = df_raw[mapping.invoiceId].astype(str).str.strip()
        inv = inv.where(
            df_raw[mapping.invoiceId].notna() & (inv != ""),
            other="ROW-" + df_raw.index.astype(str),
        )
        work["invoice"] = inv
    else:
        work["invoice"] = (
            "SYN-"
            + work["customer_id"].fillna("missing")
            + "_"
            + work["invoice_date"].dt.strftime("%Y-%m-%d").fillna("na")
        )

    for target_col, src_col, max_len in (
        ("country", mapping.countryColumn, 100),
        ("name", mapping.customerNameColumn, 255),
        ("email", mapping.customerEmailColumn, 255),
        ("source_segment", mapping.segmentColumn, 50),
    ):
        if src_col:
            val = df_raw[src_col].astype(str).str.strip()
            val = val.where(df_raw[src_col].notna() & (val != "") & (val.str.lower() != "nan"))
            work[target_col] = val.str.slice(0, max_len)
        else:
            work[target_col] = None

    dropped_missing_customer = int(work["customer_id"].isna().sum())
    dropped_invalid_date = int(work["invoice_date"].isna().sum())
    dropped_invalid_amount = int((~np.isfinite(work["line_revenue"].fillna(np.nan))).sum())

    valid_mask = (
        work["customer_id"].notna()
        & work["invoice_date"].notna()
        & work["line_revenue"].notna()
        & np.isfinite(work["line_revenue"])
    )
    clean = work.loc[valid_mask].copy()

    if len(clean) == 0:
        raise ValueError(
            "No valid rows remained after cleaning missing customer IDs, dates, and amounts."
        )

    dup_subset = ["customer_id", "invoice", "invoice_date", "line_revenue"]
    dup_mask = clean.duplicated(subset=dup_subset, keep="first")
    dup_count = int(dup_mask.sum())
    if dup_count > 0:
        clean = clean.loc[~dup_mask].copy()

    clean["is_cancellation"] = (
        clean["invoice"].str.upper().str.startswith("C") | (clean["line_revenue"] < 0)
    )

    sales_customers = set(clean.loc[~clean["is_cancellation"], "customer_id"].unique())
    if not sales_customers:
        clean["is_cancellation"] = False

    notes = {
        "raw_rows": raw_count,
        "clean_rows": int(len(clean)),
        "dropped_missing_customer": dropped_missing_customer,
        "dropped_invalid_date": dropped_invalid_date,
        "dropped_invalid_amount": dropped_invalid_amount,
        "duplicate_rows_removed": dup_count,
        "date_min": clean["invoice_date"].min().date().isoformat(),
        "date_max": clean["invoice_date"].max().date().isoformat(),
    }
    return clean, notes


def _round_decimal(val: float, quant: Decimal) -> Decimal:
    return Decimal(str(float(val))).quantize(quant, rounding=ROUND_HALF_UP)


def process_csv_upload_job(
    db: Session,
    job_id: str,
    csv_text: str,
    mapping: CsvColumnMapping,
    currency: str,
    horizon_days: int,
) -> None:
    """Execute cleaning, dynamic modeling, RFM scoring, and atomic PostgreSQL swap for an UploadJob."""
    job = db.get(UploadJob, job_id)
    if not job:
        return

    try:
        job.status = "processing"
        job.stage = "cleaning"
        db.commit()

        df_raw = _read_csv_dataframe(csv_text)
        clean, notes = _clean_transactions(df_raw, mapping)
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
            hist_rev = _round_decimal(row.net_revenue, CENT)
            aov = _round_decimal(row.avg_order_value, CENT)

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
                    "predicted_90d_revenue": _round_decimal(pred_val, CENT),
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
                "metric_value": _round_decimal(rec["metric_value"], EVAL_PRECISION),
                "sample_count": rec["sample_count"],
                "is_baseline": rec["is_baseline"],
            }
            for rec in eval_records
        ]

        job.stage = "persisting"
        db.add(model_run)
        chunk_size = 1000
        for idx in range(0, len(customer_rows), chunk_size):
            db.execute(insert(Customer), customer_rows[idx : idx + chunk_size])
        db.flush()

        for idx in range(0, len(metric_rows), chunk_size):
            db.execute(insert(CustomerMetric), metric_rows[idx : idx + chunk_size])
        for idx in range(0, len(prediction_rows), chunk_size):
            db.execute(insert(Prediction), prediction_rows[idx : idx + chunk_size])
        for idx in range(0, len(eval_rows), chunk_size):
            db.execute(insert(EvaluationMetric), eval_rows[idx : idx + chunk_size])

        job.status = "completed"
        job.stage = "completed"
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
    job = UploadJob(
        job_id=uuid.uuid4().hex,
        owner_id=owner_id,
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
