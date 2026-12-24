"""CSV upload preview, transaction cleaning, and persistence orchestration service."""
from __future__ import annotations

import csv
import hashlib
import io
import json
import logging
import re
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd
from pydantic import ValidationError
from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.orm import Session

from backend.app.core.cache import invalidate_owner_summary_cache
from backend.app.db.models import (
    ColumnMappingPreset,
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
    SavedMappingPreferences,
    SuggestedCsvMapping,
    ValidationReportResponse,
)
from backend.app.services.audit_service import record_audit_event
from backend.app.services.drift_service import compute_snapshot_profile, detect_upload_drift
from backend.app.services.model_artifact_service import (
    compute_text_sha256,
    delete_model_artifact,
    save_model_artifact,
)

logger = logging.getLogger(__name__)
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
    "currencyColumn": ("currency", "currency_code", "curr", "ccy", "iso_currency", "order_currency"),
    "productColumn": ("product", "product_name", "item", "item_name", "sku", "stock_code", "description"),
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
    delimiter = _sniff_csv_delimiter(cleaned_text) or ","
    reader = csv.reader(io.StringIO(cleaned_text), delimiter=delimiter)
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
        currencyColumn=find_match(_ALIAS_MAP["currencyColumn"]),
        productColumn=find_match(_ALIAS_MAP["productColumn"]),
    )


def _compute_header_signature(columns: List[str]) -> str:
    normalized = sorted({_normalize_col_name(col) for col in columns if str(col).strip()})
    raw_sig = "\x1f".join(normalized).encode("utf-8")
    return hashlib.sha256(raw_sig).hexdigest()


def extract_csv_headers(csv_text: str) -> List[str]:
    """Read only the header row of an uploaded CSV for column-mapping preset persistence."""
    sample_df = _read_csv_dataframe(csv_text.lstrip("\ufeff"), nrows=0)
    return list(sample_df.columns)


def _filter_mapping_to_columns(
    mapping: CsvColumnMapping,
    available_columns: set[str],
) -> Optional[CsvColumnMapping]:
    """Verify required mapped columns exist in the new CSV and drop missing optional fields."""
    if mapping.customerId not in available_columns or mapping.invoiceDate not in available_columns:
        return None
    if mapping.amountMode == "line_total":
        if not mapping.amountColumn or mapping.amountColumn not in available_columns:
            return None
    else:
        if (
            not mapping.quantityColumn
            or mapping.quantityColumn not in available_columns
            or not mapping.unitPriceColumn
            or mapping.unitPriceColumn not in available_columns
        ):
            return None

    return CsvColumnMapping(
        customerId=mapping.customerId,
        invoiceDate=mapping.invoiceDate,
        invoiceId=mapping.invoiceId if mapping.invoiceId in available_columns else None,
        amountMode=mapping.amountMode,
        amountColumn=mapping.amountColumn if mapping.amountColumn in available_columns else None,
        quantityColumn=mapping.quantityColumn if mapping.quantityColumn in available_columns else None,
        unitPriceColumn=mapping.unitPriceColumn if mapping.unitPriceColumn in available_columns else None,
        countryColumn=mapping.countryColumn if mapping.countryColumn in available_columns else None,
        customerNameColumn=mapping.customerNameColumn if mapping.customerNameColumn in available_columns else None,
        customerEmailColumn=mapping.customerEmailColumn if mapping.customerEmailColumn in available_columns else None,
        segmentColumn=mapping.segmentColumn if mapping.segmentColumn in available_columns else None,
        currencyColumn=mapping.currencyColumn if mapping.currencyColumn in available_columns else None,
        productColumn=mapping.productColumn if mapping.productColumn in available_columns else None,
    )


def save_column_mapping_preset(
    db: Session,
    *,
    owner_id: str,
    columns: List[str],
    mapping: CsvColumnMapping,
    currency: str,
    date_format: DateFormatChoice,
    decimal_separator: DecimalSeparatorChoice,
) -> None:
    """Persist a user's confirmed column mapping and format choices for future uploads."""
    if not columns:
        return
    signature = _compute_header_signature(columns)
    existing = db.get(ColumnMappingPreset, (owner_id, signature))
    now = datetime.now(timezone.utc)
    if existing is None:
        preset = ColumnMappingPreset(
            owner_id=owner_id,
            header_signature=signature,
            columns_json=json.dumps(columns),
            mapping_json=mapping.model_dump_json(),
            currency=currency.upper(),
            date_format=date_format,
            decimal_separator=decimal_separator,
            updated_at=now,
        )
        db.add(preset)
    else:
        existing.columns_json = json.dumps(columns)
        existing.mapping_json = mapping.model_dump_json()
        existing.currency = currency.upper()
        existing.date_format = date_format
        existing.decimal_separator = decimal_separator
        existing.updated_at = now
    # Persist the preset and queue entry in the same admission transaction.
    db.flush()


def find_saved_column_mapping_preset(
    db: Session,
    *,
    owner_id: str,
    columns: List[str],
) -> Optional[SavedMappingPreferences]:
    """Return a saved column mapping preset matching exact headers or required column names."""
    if not columns:
        return None
    available = set(columns)
    signature = _compute_header_signature(columns)
    exact = db.get(ColumnMappingPreset, (owner_id, signature))
    candidates: list[tuple[ColumnMappingPreset, str]] = []
    if exact is not None:
        candidates.append((exact, "exact_headers"))

    recent = list(
        db.scalars(
            select(ColumnMappingPreset)
            .where(ColumnMappingPreset.owner_id == owner_id)
            .order_by(ColumnMappingPreset.updated_at.desc())
            .limit(10)
        ).all()
    )
    for item in recent:
        if exact is not None and item.header_signature == exact.header_signature:
            continue
        candidates.append((item, "matching_columns"))

    for preset, source in candidates:
        try:
            parsed = CsvColumnMapping(**json.loads(preset.mapping_json))
        except Exception:
            continue
        filtered = _filter_mapping_to_columns(parsed, available)
        if filtered is None:
            continue
        date_fmt: DateFormatChoice = (
            preset.date_format if preset.date_format in {"auto", "day_first", "month_first"} else "auto"
        )
        dec_sep: DecimalSeparatorChoice = preset.decimal_separator if preset.decimal_separator in {".", ","} else "."
        return SavedMappingPreferences(
            mapping=filtered,
            currency=preset.currency,
            dateFormat=date_fmt,
            decimalSeparator=dec_sep,
            source=source,  # type: ignore[arg-type]
        )
    return None


def preview_csv(
    filename: str,
    csv_text: str,
    *,
    db: Optional[Session] = None,
    owner_id: Optional[str] = None,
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
    saved_preferences = (
        find_saved_column_mapping_preset(db, owner_id=owner_id, columns=columns)
        if db is not None and owner_id is not None
        else None
    )

    effective_date_format = date_format
    effective_decimal_separator = decimal_separator
    effective_mapping = mapping
    if effective_mapping is None and saved_preferences is not None:
        effective_mapping = saved_preferences.mapping
        suggested = SuggestedCsvMapping(**saved_preferences.mapping.model_dump())
        if date_format == "auto":
            effective_date_format = saved_preferences.dateFormat
        if decimal_separator == ".":
            effective_decimal_separator = saved_preferences.decimalSeparator
    elif (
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
            currencyColumn=suggested.currencyColumn,
            productColumn=suggested.productColumn,
        )

    validation_report: Optional[ValidationReportResponse] = None
    if effective_mapping is not None and total_rows > 0:
        full_df = _read_csv_dataframe(cleaned_text)
        report_dict = validate_csv_transactions(
            full_df,
            effective_mapping,
            date_format=effective_date_format,
            decimal_separator=effective_decimal_separator,
            horizon_days=horizon_days,
        )
        validation_report = ValidationReportResponse(**report_dict)

    return CsvPreviewResponse(
        filename=filename,
        columns=columns,
        totalRows=total_rows,
        sampleRows=sample_rows,
        suggestedMapping=suggested,
        savedPreferences=saved_preferences,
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


class _JobCancelledError(Exception):
    """Raised internally when a user cancels an active upload job mid-flight."""


def _update_job_stage(db: Session, job_id: str, stage: str) -> None:
    job = db.get(UploadJob, job_id)
    if job is None:
        return
    db.refresh(job)
    if job.cancel_requested or job.status == "cancelled":
        raise _JobCancelledError("Upload job cancelled by user.")
    job.stage = stage
    job.heartbeat_at = datetime.now(timezone.utc)
    db.commit()


def _summarize_top_products(clean: pd.DataFrame) -> Optional[Dict[str, Any]]:
    """Compute top-selling and high-return product stats when a product column was mapped."""
    if "product_name" not in clean.columns:
        return None
    prod_df = clean.loc[clean["product_name"].notna()].copy()
    if prod_df.empty:
        return None

    sales_df = prod_df.loc[~prod_df["is_cancellation"] & (prod_df["line_revenue"] > 0)]
    returns_df = prod_df.loc[prod_df["is_cancellation"] | (prod_df["line_revenue"] < 0)]

    top_selling = []
    if not sales_df.empty:
        grouped = (
            sales_df.groupby("product_name", as_index=False)
            .agg(revenue=("line_revenue", "sum"), orders=("invoice", "nunique"))
            .sort_values("revenue", ascending=False)
            .head(5)
        )
        top_selling = [
            {
                "product": str(r.product_name),
                "revenue": round(float(r.revenue), 2),
                "orders": int(r.orders),
            }
            for r in grouped.itertuples(index=False)
        ]

    high_return = []
    if not returns_df.empty:
        ret_grouped = (
            returns_df.groupby("product_name", as_index=False)
            .agg(returnAmount=("line_revenue", "sum"), returnLines=("invoice", "size"))
            .sort_values("returnAmount", ascending=True)
            .head(5)
        )
        high_return = [
            {
                "product": str(r.product_name),
                "returnAmount": round(float(abs(r.returnAmount)), 2),
                "returnLines": int(r.returnLines),
            }
            for r in ret_grouped.itertuples(index=False)
        ]

    if not top_selling and not high_return:
        return None
    return {"topSelling": top_selling, "highReturn": high_return}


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
    worker_id: Optional[str] = None,
) -> None:
    """Execute validation, cleaning, dynamic modeling, RFM scoring, and tenant-scoped persistence."""
    job = db.get(UploadJob, job_id)
    if not job:
        return
    if job.cancel_requested or job.status == "cancelled":
        job.status = "cancelled"
        job.stage = "cancelled"
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
        return

    artifact_info = None
    try:
        now = datetime.now(timezone.utc)
        job.status = "processing"
        job.stage = "validating"
        job.started_at = job.started_at or now
        job.heartbeat_at = now
        if worker_id:
            job.worker_id = worker_id[:64]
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

        _update_job_stage(db, job_id, "cleaning")
        clean, notes = _clean_transactions(
            df_raw,
            mapping,
            date_format=date_format,
            decimal_separator=decimal_separator,
        )
        job = db.get(UploadJob, job_id)
        if job is not None:
            job.raw_rows = notes["raw_rows"]
            job.clean_rows = notes["clean_rows"]
            job.heartbeat_at = datetime.now(timezone.utc)
            db.commit()

        def _stage_hook(stage_name: str) -> None:
            _update_job_stage(db, job_id, stage_name)

        snap, pred_series, eval_records, model_meta = train_and_predict_clv(
            clean,
            horizon_days,
            stage_callback=_stage_hook,
        )

        _update_job_stage(db, job_id, "saving")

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
        is_existing_dataset = bool(job.dataset_id and job.dataset_id != job.job_id)
        dataset_id = job.dataset_id or job.job_id
        cutoff_date = model_meta["cutoff_date"]
        model_run_id = f"csv_{job_id[:8]}_{cutoff_date.isoformat()}"
        data_hash = compute_text_sha256(csv_text)
        cohort_profile = compute_snapshot_profile(clean, snap)
        drift_summary = detect_upload_drift(
            db,
            owner_id=owner_id,
            current_dataset_id=dataset_id,
            current_profile=cohort_profile,
        )
        top_products = _summarize_top_products(clean)
        eval_summary = {
            "evaluation_mode": model_meta["evaluation_mode"],
            "span_days": model_meta["span_days"],
            "notes": notes,
            "cohort_profile": cohort_profile,
            **({"top_products": top_products} if top_products is not None else {}),
        }

        artifact_info = save_model_artifact(
            owner_id=owner_id,
            model_run_id=model_run_id,
            fitted_model=model_meta.get("fitted_model"),
            metadata={
                "model_name": model_meta["model_name"],
                "cutoff_date": cutoff_date.isoformat(),
                "horizon_days": horizon_days,
                "seed": model_meta.get("seed"),
                "data_hash": data_hash,
                "evaluation_mode": model_meta["evaluation_mode"],
                "best_params": model_meta.get("best_params"),
            },
        )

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
        intervals_map = model_meta.get("intervals_by_customer", {})
        drivers_map = model_meta.get("drivers_by_customer", {})
        insufficient_map = model_meta.get("insufficient_history_by_customer", {})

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
            interval = intervals_map.get(cid)
            drivers = drivers_map.get(cid)
            prediction_rows.append(
                {
                    "owner_id": owner_id,
                    "dataset_id": dataset_id,
                    "customer_id": cid,
                    "model_run_id": model_run_id,
                    "predicted_90d_revenue": round_decimal(pred_val, CENT),
                    "confidence_low": round_decimal(interval[0], CENT) if interval else None,
                    "confidence_high": round_decimal(interval[1], CENT) if interval else None,
                    "drivers_json": json.dumps(drivers) if drivers else None,
                    "insufficient_history": bool(insufficient_map.get(cid, False)),
                }
            )

        diagnostics = model_meta.get("diagnostics") or {}
        tuning_trials = model_meta.get("tuning_trials") or []
        model_run = ModelRun(
            owner_id=owner_id,
            dataset_id=dataset_id,
            model_run_id=model_run_id,
            model_name=model_meta["model_name"],
            version="user-csv-v2",
            cutoff_date=cutoff_date,
            horizon_days=horizon_days,
            data_source_version=f"csv:{job.filename[:80]}",
            policy_version="dynamic-csv-v1",
            policy_status="user_uploaded",
            currency=currency.upper(),
            training_cohort_size=model_meta["training_cohort_size"],
            status="completed",
            evaluation_summary=json.dumps(eval_summary),
            seed=model_meta.get("seed"),
            data_hash=data_hash,
            artifact_path=artifact_info["artifact_path"] if artifact_info else None,
            artifact_hash=artifact_info["artifact_hash"] if artifact_info else None,
            artifact_size_bytes=artifact_info["artifact_size_bytes"] if artifact_info else None,
            tuning_summary=json.dumps(tuning_trials) if tuning_trials else None,
            drift_summary=json.dumps(drift_summary) if drift_summary else None,
            diagnostics_json=json.dumps(diagnostics) if diagnostics else None,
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
        if is_existing_dataset:
            existing_customers = {
                cust.customer_id: cust
                for cust in db.scalars(
                    select(Customer).where(
                        Customer.owner_id == owner_id,
                        Customer.dataset_id == dataset_id,
                    )
                ).all()
            }
            new_customer_rows: List[Dict[str, Any]] = []
            for row in customer_rows:
                existing = existing_customers.get(row["customer_id"])
                if existing is not None:
                    existing.country = row["country"]
                    existing.name = row["name"]
                    existing.email = row["email"]
                    existing.first_purchase_date = row["first_purchase_date"]
                else:
                    new_customer_rows.append(row)
            for chunk in iter_chunks(new_customer_rows):
                db.execute(insert(Customer), chunk)
            db.flush()
            db.execute(
                delete(CustomerMetric).where(
                    CustomerMetric.owner_id == owner_id,
                    CustomerMetric.dataset_id == dataset_id,
                    CustomerMetric.snapshot_date == cutoff_date,
                )
            )
        else:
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

        job = db.get(UploadJob, job_id, populate_existing=True, with_for_update=True)
        if job is None:
            raise RuntimeError("Upload job disappeared before completion.")
        if job.cancel_requested:
            raise _JobCancelledError("Upload cancelled before publication.")
        job.status = "completed"
        job.stage = "completed"
        job.dataset_id = dataset_id
        job.customers_processed = len(customer_rows)
        job.model_run_id = model_run_id
        job.cutoff_date = cutoff_date
        job.evaluation_mode = model_meta["evaluation_mode"]
        job.summary_notes = json.dumps(notes)
        job.drift_json = json.dumps(drift_summary) if drift_summary else None
        job.completed_at = datetime.now(timezone.utc)
        job.heartbeat_at = job.completed_at
        # The scheduler needs one usable source. Preserve failed/cancelled jobs for retry.
        if job.csv_text and job.mapping_json:
            db.execute(
                update(UploadJob)
                .where(
                    UploadJob.owner_id == owner_id,
                    UploadJob.dataset_id == dataset_id,
                    UploadJob.job_id != job_id,
                    UploadJob.status == "completed",
                    UploadJob.csv_text.is_not(None),
                    UploadJob.created_at <= job.created_at,
                )
                .values(csv_text=None)
            )
        record_audit_event(
            db,
            owner_id=owner_id,
            action="dataset.uploaded",
            resource_type="dataset",
            resource_id=dataset_id,
            resource_name=dataset_name.strip() if dataset_name else job.filename,
            details={
                "filename": job.filename,
                "currency": currency.upper(),
                "horizonDays": horizon_days,
                "rawRows": notes["raw_rows"],
                "cleanRows": notes["clean_rows"],
                "customersProcessed": len(customer_rows),
            },
        )
        db.commit()
        artifact_info = None
        invalidate_owner_summary_cache(owner_id)
    except _JobCancelledError:
        db.rollback()
        if artifact_info:
            delete_model_artifact(artifact_info["artifact_path"])
        cancelled_job = db.get(UploadJob, job_id)
        if cancelled_job:
            cancelled_job.status = "cancelled"
            cancelled_job.stage = "cancelled"
            cancelled_job.error_message = "Upload cancelled before completion."
            cancelled_job.completed_at = datetime.now(timezone.utc)
            db.commit()
    except Exception as exc:
        db.rollback()
        if artifact_info:
            delete_model_artifact(artifact_info["artifact_path"])
        logger.exception("CSV upload job %s failed (%s)", job_id, type(exc).__name__)
        safe_message = (
            str(exc)[:500]
            if isinstance(exc, ValueError)
            else "Processing failed due to an unexpected server error. Please retry or contact support."
        )
        failed_job = db.get(UploadJob, job_id)
        if failed_job:
            failed_job.status = "failed"
            failed_job.stage = "failed"
            failed_job.error_message = safe_message
            failed_job.completed_at = datetime.now(timezone.utc)
            record_audit_event(
                db,
                owner_id=failed_job.owner_id,
                action="dataset.upload_failed",
                resource_type="upload_job",
                resource_id=job_id,
                resource_name=failed_job.filename,
                details={"error": type(exc).__name__ if not isinstance(exc, ValueError) else safe_message[:200]},
            )
            db.commit()


def create_upload_job(
    db: Session,
    *,
    owner_id: str,
    filename: str,
    currency: str,
    horizon_days: int,
    csv_text: Optional[str] = None,
    mapping: Optional[CsvColumnMapping] = None,
    date_format: DateFormatChoice = "auto",
    decimal_separator: DecimalSeparatorChoice = ".",
    dataset_name: Optional[str] = None,
) -> UploadJob:
    """Persist a queued UploadJob row (with stored payload for worker/retry) and return it."""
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
        csv_text=csv_text,
        mapping_json=mapping.model_dump_json() if mapping is not None else None,
        date_format=date_format,
        decimal_separator=decimal_separator,
        dataset_name=dataset_name[:255] if dataset_name else None,
        cancel_requested=False,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def cancel_upload_job(db: Session, *, owner_id: str, job_id: str) -> UploadJob:
    """Cancel a queued job immediately or flag an active processing job for cooperative stop."""
    job = db.scalar(
        select(UploadJob)
        .where(UploadJob.job_id == job_id, UploadJob.owner_id == owner_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if not job:
        raise ValueError("NOT_FOUND")
    if job.status in {"completed", "failed", "cancelled"}:
        raise RuntimeError(f"Upload job is already '{job.status}'.")

    job.cancel_requested = True
    if job.status == "queued":
        job.status = "cancelled"
        job.stage = "cancelled"
        job.error_message = "Upload cancelled before processing started."
        job.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(job)
    return job


def reset_job_for_retry(db: Session, *, owner_id: str, job_id: str) -> tuple[UploadJob, CsvColumnMapping]:
    """Re-queue a failed or cancelled upload job using its stored CSV text and column mapping."""
    job = db.scalar(
        select(UploadJob)
        .where(UploadJob.job_id == job_id, UploadJob.owner_id == owner_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if not job:
        raise ValueError("NOT_FOUND")
    if job.status not in {"failed", "cancelled"}:
        raise RuntimeError(f"Only failed or cancelled jobs can be retried (current status: {job.status}).")
    if not job.csv_text or not job.mapping_json:
        raise RuntimeError("This upload job does not have stored CSV data to retry.")

    try:
        mapping = CsvColumnMapping(**json.loads(job.mapping_json))
    except (json.JSONDecodeError, TypeError, ValidationError) as exc:
        raise RuntimeError("Stored column mapping for this job is corrupted and cannot be retried.") from exc
    job.status = "queued"
    job.stage = "queued"
    job.cancel_requested = False
    job.error_message = None
    job.completed_at = None
    job.started_at = None
    job.heartbeat_at = None
    job.worker_id = None
    db.commit()
    db.refresh(job)
    return job, mapping
