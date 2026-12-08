"""Flexible user CSV ingestion, cleaning, dynamic CLV modeling, and RFM scoring."""
from __future__ import annotations

import io
import json
import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sqlalchemy import delete
from sqlalchemy.orm import Session

from backend.app.db.models import (
    Customer,
    CustomerMetric,
    EvaluationMetric,
    ModelRun,
    Prediction,
    UploadJob,
)
from backend.app.schemas.upload import (
    CsvColumnMapping,
    CsvPreviewResponse,
    SuggestedCsvMapping,
)
from backend.app.services.segmentation import classify_rfm_customer

FEATURE_COLUMNS = [
    "recency_days",
    "tenure_days",
    "frequency",
    "net_revenue",
    "sales_revenue",
    "return_revenue",
    "avg_order_value",
    "rev_last_90d",
    "rev_last_180d",
    "orders_last_90d",
    "orders_last_180d",
]

TARGET_COLUMN = "target_net_revenue_90d"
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


def _read_csv_dataframe(csv_text: str, *, nrows: Optional[int] = None) -> pd.DataFrame:
    cleaned_text = csv_text.lstrip("\ufeff")
    if not cleaned_text.strip():
        raise ValueError("Uploaded CSV file is empty.")

    try:
        df = pd.read_csv(
            io.StringIO(cleaned_text),
            sep=None,
            engine="python",
            nrows=nrows,
            dtype=str,
            keep_default_na=True,
        )
    except Exception:
        df = pd.read_csv(
            io.StringIO(cleaned_text),
            nrows=nrows,
            dtype=str,
            keep_default_na=True,
        )

    df.columns = [str(col).strip() for col in df.columns]
    if len(df.columns) == 0:
        raise ValueError("Uploaded CSV does not contain any column headers.")
    return df


def suggest_column_mapping(columns: List[str]) -> SuggestedCsvMapping:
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
    elif quantity_col and unit_price_col and _normalize_col_name(unit_price_col) in {"price", "unitprice", "unit_price"}:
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
    df_all = _read_csv_dataframe(csv_text)
    columns = list(df_all.columns)
    sample_df = df_all.head(5)
    sample_rows: List[Dict[str, Optional[str]]] = []
    for row in sample_df.to_dict(orient="records"):
        sample_rows.append(
            {str(k): (None if pd.isna(v) else str(v)) for k, v in row.items()}
        )

    return CsvPreviewResponse(
        filename=filename,
        columns=columns,
        totalRows=int(len(df_all)),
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
    cust_series = cust_series.where(df_raw[mapping.customerId].notna() & (cust_series != "") & (cust_series.str.lower() != "nan"))
    # Normalize float-like integer IDs such as "12346.0" -> "12346"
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
        inv = inv.where(df_raw[mapping.invoiceId].notna() & (inv != ""), other="ROW-" + df_raw.index.astype(str))
        work["invoice"] = inv
    else:
        # Synthesize order keys per customer + date when CSV has no order/invoice ID column
        work["invoice"] = (
            work["customer_id"].fillna("missing")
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
        raise ValueError("No valid rows remained after cleaning missing customer IDs, dates, and amounts.")

    # Drop exact duplicate rows across core transaction fields
    dup_subset = ["customer_id", "invoice", "invoice_date", "line_revenue"]
    dup_count = int(clean.duplicated(subset=dup_subset, keep="first").sum())
    if dup_count > 0:
        clean = clean.loc[~clean.duplicated(subset=dup_subset, keep="first")].copy()

    clean["is_cancellation"] = (
        clean["invoice"].str.upper().str.startswith("C") | (clean["line_revenue"] < 0)
    )

    # Ensure every customer has at least one non-cancellation row if all rows were negative;
    # if a customer only has cancellations/refunds, treat those dates as purchase baseline so they aren't dropped.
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


def _build_snapshot(
    lines: pd.DataFrame,
    cutoff: pd.Timestamp,
    horizon_days: int,
    *,
    with_target: bool = True,
) -> pd.DataFrame:
    cutoff = pd.Timestamp(cutoff)
    end = cutoff + pd.Timedelta(days=horizon_days)

    hist = lines[lines["invoice_date"] < cutoff]
    sales = hist[~hist["is_cancellation"]]
    returns = hist[hist["is_cancellation"]]

    if len(sales) == 0:
        return pd.DataFrame()

    g = sales.groupby("customer_id")
    feat = pd.DataFrame(
        {
            "first_purchase_date": g["invoice_date"].min(),
            "last_purchase_date": g["invoice_date"].max(),
            "frequency": g["invoice"].nunique(),
            "sales_revenue": g["line_revenue"].sum(),
        }
    )
    feat["return_revenue"] = returns.groupby("customer_id")["line_revenue"].sum()
    feat["return_revenue"] = feat["return_revenue"].fillna(0.0)
    feat["net_revenue"] = feat["sales_revenue"] + feat["return_revenue"]
    feat["recency_days"] = (cutoff - feat["last_purchase_date"]).dt.days.clip(lower=0)
    feat["tenure_days"] = (cutoff - feat["first_purchase_date"]).dt.days.clip(lower=0)
    feat["avg_order_value"] = feat["sales_revenue"] / feat["frequency"].clip(lower=1)

    for days in (90, 180):
        recent = hist[hist["invoice_date"] >= cutoff - pd.Timedelta(days=days)]
        feat[f"rev_last_{days}d"] = recent.groupby("customer_id")["line_revenue"].sum()
        feat[f"orders_last_{days}d"] = (
            recent[~recent["is_cancellation"]].groupby("customer_id")["invoice"].nunique()
        )
    for col in ("rev_last_90d", "rev_last_180d", "orders_last_90d", "orders_last_180d"):
        feat[col] = feat[col].fillna(0.0)

    feat = feat.reset_index()
    feat.insert(1, "cutoff_date", cutoff)

    if with_target:
        fut = lines[(lines["invoice_date"] >= cutoff) & (lines["invoice_date"] < end)]
        target = fut.groupby("customer_id")["line_revenue"].sum()
        feat[TARGET_COLUMN] = feat["customer_id"].map(target).fillna(0.0)

    return feat


def _compute_eval_metrics(actual: pd.Series, predicted: pd.Series) -> Dict[str, float]:
    err = predicted - actual
    return {
        "MAE": float(np.abs(err).mean()),
        "RMSE": float(np.sqrt((err**2).mean())),
        "Bias": float(err.mean()),
        "zero_spend_share": float((actual == 0).mean()),
    }


def _fit_rf(train_df: pd.DataFrame) -> RandomForestRegressor:
    model = RandomForestRegressor(
        n_estimators=120,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(train_df[FEATURE_COLUMNS], train_df[TARGET_COLUMN])
    return model


def _baseline_prev_horizon(df: pd.DataFrame) -> pd.Series:
    return df["rev_last_90d"]


def _baseline_rate(df: pd.DataFrame, horizon_days: int) -> pd.Series:
    return df["net_revenue"] / df["tenure_days"].clip(lower=horizon_days) * horizon_days


def _run_dynamic_modeling(
    clean: pd.DataFrame,
    horizon_days: int,
) -> Tuple[pd.DataFrame, pd.Series, List[Dict[str, Any]], Dict[str, Any]]:
    min_date = clean["invoice_date"].min().normalize()
    max_date = clean["invoice_date"].max().normalize()
    span_days = int((max_date - min_date).days)
    final_cutoff = max_date + pd.Timedelta(days=1)

    snap = _build_snapshot(clean, final_cutoff, horizon_days, with_target=False)
    if len(snap) == 0:
        raise ValueError("No eligible customer purchase history found to score.")

    eval_records: List[Dict[str, Any]] = []
    model_name = "RandomForestRegressor"
    evaluation_mode = "run_rate_short_history"

    # Attempt full 3-stage out-of-time evaluation when history spans >= 3 * horizon_days
    test_cutoff = max_date - pd.Timedelta(days=horizon_days - 1)
    val_cutoff = test_cutoff - pd.Timedelta(days=horizon_days)

    if span_days >= 3 * horizon_days and val_cutoff > min_date + pd.Timedelta(days=45):
        train_span_end = val_cutoff - pd.Timedelta(days=horizon_days)
        train_start = min_date + pd.Timedelta(days=30)
        if train_span_end > train_start:
            cutoffs = pd.date_range(train_start, train_span_end, periods=min(3, max(1, (train_span_end - train_start).days // 30)))
        elif val_cutoff - pd.Timedelta(days=horizon_days) > min_date + pd.Timedelta(days=14):
            cutoffs = [val_cutoff - pd.Timedelta(days=horizon_days)]
        else:
            cutoffs = []

        train_parts = [_build_snapshot(clean, c, horizon_days, with_target=True) for c in cutoffs]
        train_df = pd.concat([p for p in train_parts if len(p) > 0], ignore_index=True) if train_parts else pd.DataFrame()
        val_df = _build_snapshot(clean, val_cutoff, horizon_days, with_target=True)
        test_df = _build_snapshot(clean, test_cutoff, horizon_days, with_target=True)

        if len(train_df) >= 20 and len(val_df) >= 15 and len(test_df) >= 15:
            m1 = _fit_rf(train_df)
            val_preds = {
                model_name: pd.Series(m1.predict(val_df[FEATURE_COLUMNS]), index=val_df.index),
                "baseline_prev90": _baseline_prev_horizon(val_df),
                "baseline_rate": _baseline_rate(val_df, horizon_days),
            }
            for name, pred in val_preds.items():
                for k, v in _compute_eval_metrics(val_df[TARGET_COLUMN], pred).items():
                    eval_records.append(
                        {
                            "split_name": "validation",
                            "metric_name": f"{name}.{k}",
                            "metric_value": v,
                            "sample_count": int(len(val_df)),
                            "is_baseline": name != model_name,
                        }
                    )

            trainval_df = pd.concat([train_df, val_df], ignore_index=True)
            m2 = _fit_rf(trainval_df)
            test_preds = {
                model_name: pd.Series(m2.predict(test_df[FEATURE_COLUMNS]), index=test_df.index),
                "baseline_prev90": _baseline_prev_horizon(test_df),
                "baseline_rate": _baseline_rate(test_df, horizon_days),
            }
            for name, pred in test_preds.items():
                for k, v in _compute_eval_metrics(test_df[TARGET_COLUMN], pred).items():
                    eval_records.append(
                        {
                            "split_name": "test",
                            "metric_name": f"{name}.{k}",
                            "metric_value": v,
                            "sample_count": int(len(test_df)),
                            "is_baseline": name != model_name,
                        }
                    )

            all_labelled = pd.concat([trainval_df, test_df], ignore_index=True)
            final_model = _fit_rf(all_labelled)
            pred_series = pd.Series(
                final_model.predict(snap[FEATURE_COLUMNS]),
                index=snap["customer_id"],
            )
            evaluation_mode = "out_of_time_rf"
            meta = {
                "model_name": model_name,
                "cutoff_date": final_cutoff.date(),
                "training_cohort_size": int(len(all_labelled)),
                "evaluation_mode": evaluation_mode,
                "span_days": span_days,
            }
            return snap, pred_series, eval_records, meta

    # Single chronological holdout split for medium histories (>= horizon + 45 days)
    if span_days >= horizon_days + 45:
        single_test_cutoff = max_date - pd.Timedelta(days=horizon_days - 1)
        single_train_cutoff = min_date + pd.Timedelta(days=max(21, (single_test_cutoff - min_date).days // 2))
        if single_train_cutoff < single_test_cutoff:
            tr_df = _build_snapshot(clean, single_train_cutoff, horizon_days, with_target=True)
            te_df = _build_snapshot(clean, single_test_cutoff, horizon_days, with_target=True)
            if len(tr_df) >= 15 and len(te_df) >= 10:
                m_split = _fit_rf(tr_df)
                te_preds = {
                    model_name: pd.Series(m_split.predict(te_df[FEATURE_COLUMNS]), index=te_df.index),
                    "baseline_prev90": _baseline_prev_horizon(te_df),
                    "baseline_rate": _baseline_rate(te_df, horizon_days),
                }
                for name, pred in te_preds.items():
                    for k, v in _compute_eval_metrics(te_df[TARGET_COLUMN], pred).items():
                        eval_records.append(
                            {
                                "split_name": "test",
                                "metric_name": f"{name}.{k}",
                                "metric_value": v,
                                "sample_count": int(len(te_df)),
                                "is_baseline": name != model_name,
                            }
                        )
                all_labelled = pd.concat([tr_df, te_df], ignore_index=True)
                final_model = _fit_rf(all_labelled)
                pred_series = pd.Series(
                    final_model.predict(snap[FEATURE_COLUMNS]),
                    index=snap["customer_id"],
                )
                evaluation_mode = "single_split_rf"
                meta = {
                    "model_name": model_name,
                    "cutoff_date": final_cutoff.date(),
                    "training_cohort_size": int(len(all_labelled)),
                    "evaluation_mode": evaluation_mode,
                    "span_days": span_days,
                }
                return snap, pred_series, eval_records, meta

    # Honest short-history fallback: rate-based forecast without fabricated out-of-time accuracy
    pred_values = _baseline_rate(snap, horizon_days)
    pred_series = pd.Series(pred_values.to_numpy(), index=snap["customer_id"])
    meta = {
        "model_name": "RunRateBaseline",
        "cutoff_date": final_cutoff.date(),
        "training_cohort_size": int(len(snap)),
        "evaluation_mode": "run_rate_short_history",
        "span_days": span_days,
    }
    return snap, pred_series, eval_records, meta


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

        snap, pred_series, eval_records, model_meta = _run_dynamic_modeling(clean, horizon_days)

        job.stage = "scoring"
        db.commit()

        # Gather optional customer profile attributes (latest non-null per customer)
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

        cutoff_date = model_meta["cutoff_date"]
        model_run_id = f"csv_{job_id[:8]}_{cutoff_date.isoformat()}"
        eval_summary = {
            "evaluation_mode": model_meta["evaluation_mode"],
            "span_days": model_meta["span_days"],
            "notes": notes,
        }

        # Atomically replace workspace analytics tables with the uploaded dataset
        db.execute(delete(EvaluationMetric))
        db.execute(delete(Prediction))
        db.execute(delete(CustomerMetric))
        db.execute(delete(ModelRun))
        db.execute(delete(Customer))

        customers_batch: List[Customer] = []
        metrics_batch: List[CustomerMetric] = []
        predictions_batch: List[Prediction] = []

        for row in snap.to_dict(orient="records"):
            cid = str(row["customer_id"])
            prof = profile_df.loc[cid] if cid in profile_df.index else None
            country = None if prof is None or pd.isna(prof["country"]) else str(prof["country"])
            cname = None if prof is None or pd.isna(prof["name"]) else str(prof["name"])
            cemail = None if prof is None or pd.isna(prof["email"]) else str(prof["email"])
            src_seg = None if prof is None or pd.isna(prof["source_segment"]) else str(prof["source_segment"])

            first_purchase = pd.Timestamp(row["first_purchase_date"]).date()
            last_purchase = pd.Timestamp(row["last_purchase_date"]).date()
            recency_days = int(row["recency_days"])
            frequency = int(row["frequency"])
            hist_rev = _round_decimal(row["net_revenue"], CENT)
            aov = _round_decimal(row["avg_order_value"], CENT)

            classification = classify_rfm_customer(
                recency_days=recency_days,
                frequency=frequency,
                historical_revenue=hist_rev,
            )

            customers_batch.append(
                Customer(
                    customer_id=cid,
                    country=country,
                    name=cname,
                    email=cemail,
                    first_purchase_date=first_purchase,
                )
            )
            metrics_batch.append(
                CustomerMetric(
                    customer_id=cid,
                    snapshot_date=cutoff_date,
                    frequency=frequency,
                    recency_days=recency_days,
                    monetary_value=aov,
                    historical_revenue=hist_rev,
                    total_orders=frequency,
                    last_purchase_date=last_purchase,
                    segment=src_seg or classification.segment,
                    churn_risk=classification.churn_risk,
                    churn_probability=classification.churn_probability,
                    p_active=classification.p_active,
                )
            )
            pred_val = float(pred_series.get(cid, 0.0))
            predictions_batch.append(
                Prediction(
                    customer_id=cid,
                    model_run_id=model_run_id,
                    predicted_90d_revenue=_round_decimal(pred_val, CENT),
                )
            )

        model_run = ModelRun(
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
        )

        eval_batch = [
            EvaluationMetric(
                model_run_id=model_run_id,
                split_name=rec["split_name"],
                metric_name=rec["metric_name"],
                metric_value=_round_decimal(rec["metric_value"], EVAL_PRECISION),
                sample_count=rec["sample_count"],
                is_baseline=rec["is_baseline"],
            )
            for rec in eval_records
        ]

        job.stage = "persisting"
        db.add_all(customers_batch)
        db.add(model_run)
        db.flush()
        db.add_all(metrics_batch)
        db.add_all(predictions_batch)
        if eval_batch:
            db.add_all(eval_batch)

        job.status = "completed"
        job.stage = "completed"
        job.customers_processed = len(customers_batch)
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
    filename: str,
    currency: str,
    horizon_days: int,
) -> UploadJob:
    job = UploadJob(
        job_id=uuid.uuid4().hex,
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
