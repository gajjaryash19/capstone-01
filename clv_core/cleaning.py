"""Shared transaction cleaning and pre-training CSV validation rules."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Literal, Mapping, Optional, Tuple

import numpy as np
import pandas as pd

from clv_core.config import NON_PRODUCT_STOCK_CODES

DateFormatOption = Literal["auto", "day_first", "month_first"]
DecimalSeparatorOption = Literal[".", ","]
MAX_UPLOAD_ROWS = 250_000


def signed_line_revenue(
    quantity: pd.Series | float,
    unit_price: pd.Series | float,
    is_cancellation: pd.Series | bool,
) -> pd.Series | float:
    """Calculate signed line revenue, forcing cancellation invoices non-positive."""
    amount = quantity * unit_price
    if isinstance(is_cancellation, pd.Series):
        if not isinstance(amount, pd.Series):
            amount = pd.Series(amount, index=is_cancellation.index)
        return amount.where(~is_cancellation, -amount.abs())
    return -abs(amount) if is_cancellation else amount


def normalize_customer_ids(series: pd.Series) -> pd.Series:
    """Normalize customer identifiers without inventing missing IDs."""
    text = series.astype(str).str.strip()
    valid = series.notna() & (text != "") & (~text.str.lower().isin({"nan", "none", "null", "na"}))
    normalized = text.where(valid)
    return normalized.str.replace(r"^(\d+)\.0$", r"\1", regex=True).str.slice(0, 64)


def parse_numeric_series(
    series: pd.Series,
    *,
    decimal_separator: DecimalSeparatorOption = ".",
) -> pd.Series:
    """Parse monetary or quantity text respecting dot or comma decimal separators."""
    text = series.astype(str).str.strip().str.replace(r"[£$€¥₹\s]", "", regex=True)
    if decimal_separator == ",":
        text = text.str.replace(".", "", regex=False).str.replace(",", ".", regex=False)
    else:
        text = text.str.replace(",", "", regex=False)
    cleaned = text.replace({"": np.nan, "nan": np.nan, "None": np.nan, "null": np.nan, "N/A": np.nan})
    return pd.to_numeric(cleaned, errors="coerce")


def parse_datetime_series(
    series: pd.Series,
    *,
    date_format: DateFormatOption = "auto",
) -> pd.Series:
    """Parse transaction dates cleanly according to the selected day/month ordering."""
    if date_format == "day_first":
        parsed = pd.to_datetime(series, errors="coerce", dayfirst=True)
    elif date_format == "month_first":
        parsed = pd.to_datetime(series, errors="coerce", dayfirst=False)
    else:
        parsed = pd.to_datetime(series, errors="coerce")

    if getattr(parsed.dt, "tz", None) is not None:
        parsed = parsed.dt.tz_localize(None)
    return parsed


def _rule_row(rule: str, mask: pd.Series, df: pd.DataFrame) -> Dict[str, Any]:
    return {
        "rule": rule,
        "rows": int(mask.sum()),
        "pct_of_rows": round(100 * float(mask.mean()), 3) if len(df) else 0.0,
        "revenue_gbp": round(float(df.loc[mask, "line_revenue"].sum()), 2) if len(df) else 0.0,
    }


def clean_retail_workbook_dataframe(
    raw: pd.DataFrame,
    *,
    non_product_codes: set[str] | frozenset[str] = NON_PRODUCT_STOCK_CODES,
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Apply the approved workbook cleaning policy and return (clean_lines, report_df)."""
    df = raw
    rules = [
        _rule_row("TOTAL raw rows", pd.Series(True, index=df.index), df),
        _rule_row("Missing Customer ID (excluded: cannot be assigned)", df["customer_id"].isna(), df),
        _rule_row(
            "Cancellation invoices (invoice starts with C) [kept with signed line revenue]",
            df["is_cancellation"],
            df,
        ),
    ]
    if "cancellation_sign_adjusted" in df:
        rules.append(
            _rule_row(
                "Positive cancellation line signs normalized to negative",
                df["cancellation_sign_adjusted"],
                df,
            )
        )
    rules.extend(
        [
            _rule_row("Negative quantity [KEPT if price > 0, else dropped]", df["quantity"] < 0, df),
            _rule_row("Zero quantity [kept if other rules pass]", df["quantity"] == 0, df),
            _rule_row("Unit price <= 0 (excluded: free/adjustment lines)", df["unit_price"] <= 0, df),
            _rule_row("Negative unit price (excluded from customer outputs)", df["unit_price"] < 0, df),
            _rule_row("Zero unit price (excluded from customer outputs)", df["unit_price"] == 0, df),
        ]
    )

    non_product = df["stock_code"].str.upper().isin(non_product_codes)
    rules.append(
        _rule_row("Non-product stock codes (postage, fees, adjustments) (excluded)", non_product, df)
    )

    exact_line_fields = [
        "invoice",
        "stock_code",
        "description",
        "quantity",
        "invoice_date",
        "unit_price",
        "customer_id",
        "country",
    ]
    duplicate_within_sheet = df.duplicated(subset=exact_line_fields + ["source_sheet"], keep="first")
    duplicate_all = df.duplicated(subset=exact_line_fields, keep="first")
    duplicate_cross_sheet = duplicate_all & ~duplicate_within_sheet

    rules.append(
        _rule_row(
            "Exact duplicate rows within worksheet (retained; sensitivity scenario)",
            duplicate_within_sheet,
            df,
        )
    )
    rules.append(
        _rule_row(
            "Exact duplicate line overlaps across worksheets (excluded)",
            duplicate_cross_sheet,
            df,
        )
    )
    repeated_invoice_product = df.duplicated(subset=["invoice", "stock_code"], keep="first")
    rules.append(
        _rule_row(
            "Excess rows for repeated invoice + stock code (diagnostic only; not an exclusion)",
            repeated_invoice_product,
            df,
        )
    )
    repeated_pair_sizes = df.groupby(["invoice", "stock_code"], dropna=False).size()

    keep = (
        df["customer_id"].notna()
        & (df["unit_price"] > 0)
        & ~non_product
        & ~duplicate_cross_sheet
    )
    clean = df.loc[keep].copy()
    clean["customer_id"] = clean["customer_id"].astype("int64")
    rules.append(_rule_row("ROWS KEPT after cleaning", pd.Series(True, index=clean.index), clean))

    by_year = df.assign(year=df["invoice_date"].dt.year).groupby("year").agg(
        rows=("invoice", "size"),
        invoices=("invoice", "nunique"),
        customers=("customer_id", "nunique"),
        revenue_gbp=("line_revenue", "sum"),
    )
    report = pd.DataFrame(rules)
    report.attrs["by_year"] = by_year
    report.attrs["date_range"] = (df["invoice_date"].min(), df["invoice_date"].max())
    report.attrs["clean_customers"] = clean["customer_id"].nunique()
    report.attrs["clean_invoices"] = clean["invoice"].nunique()
    report.attrs["sheet_rows"] = raw.groupby("source_sheet").size().to_dict()
    report.attrs["repeated_invoice_product_groups"] = int((repeated_pair_sizes > 1).sum())
    report.attrs["by_sheet"] = df.groupby("source_sheet", dropna=False).agg(
        rows=("invoice", "size"),
        invoices=("invoice", "nunique"),
        customers=("customer_id", "nunique"),
        revenue_gbp=("line_revenue", "sum"),
    )
    return clean, report


def _mapping_field(mapping: Any, key: str, default: Any = None) -> Any:
    if isinstance(mapping, Mapping):
        return mapping.get(key, default)
    return getattr(mapping, key, default)


def _prepare_csv_workframe(
    df_raw: pd.DataFrame,
    mapping: Any,
    *,
    date_format: DateFormatOption = "auto",
    decimal_separator: DecimalSeparatorOption = ".",
) -> Tuple[pd.DataFrame, int, int, int]:
    customer_col = _mapping_field(mapping, "customerId")
    date_col = _mapping_field(mapping, "invoiceDate")
    invoice_col = _mapping_field(mapping, "invoiceId")
    amount_mode = _mapping_field(mapping, "amountMode", "line_total")
    amount_col = _mapping_field(mapping, "amountColumn")
    quantity_col = _mapping_field(mapping, "quantityColumn")
    unit_price_col = _mapping_field(mapping, "unitPriceColumn")

    required_cols = [customer_col, date_col]
    if amount_mode == "line_total":
        if not amount_col:
            raise ValueError("Please map an Amount / Total column for line_total mode.")
        required_cols.append(amount_col)
    else:
        if not quantity_col or not unit_price_col:
            raise ValueError("Please map both Quantity and Unit Price columns.")
        required_cols.extend([quantity_col, unit_price_col])

    for opt_key in (
        "invoiceId",
        "countryColumn",
        "customerNameColumn",
        "customerEmailColumn",
        "segmentColumn",
        "currencyColumn",
        "productColumn",
    ):
        opt_col = _mapping_field(mapping, opt_key)
        if opt_col:
            required_cols.append(opt_col)

    missing_cols = [col for col in required_cols if col not in df_raw.columns]
    if missing_cols:
        raise ValueError(f"Mapped columns not found in CSV: {', '.join(missing_cols)}")

    raw_count = int(len(df_raw))
    if raw_count == 0:
        raise ValueError("Uploaded CSV contains headers but zero data rows.")
    if raw_count > MAX_UPLOAD_ROWS:
        raise ValueError(
            f"Uploaded CSV has {raw_count:,} rows, exceeding the {MAX_UPLOAD_ROWS:,} row cap."
        )

    work = pd.DataFrame(index=df_raw.index)
    work["customer_id"] = normalize_customer_ids(df_raw[customer_col])
    work["invoice_date"] = parse_datetime_series(df_raw[date_col], date_format=date_format)

    if amount_mode == "line_total":
        work["line_revenue"] = parse_numeric_series(
            df_raw[amount_col],
            decimal_separator=decimal_separator,
        )
    else:
        qty = parse_numeric_series(df_raw[quantity_col], decimal_separator=decimal_separator)
        unit_price = parse_numeric_series(
            df_raw[unit_price_col],
            decimal_separator=decimal_separator,
        )
        work["line_revenue"] = qty * unit_price

    if invoice_col:
        inv = df_raw[invoice_col].astype(str).str.strip()
        inv = inv.where(
            df_raw[invoice_col].notna() & (inv != ""),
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

    for target_col, map_key, max_len in (
        ("country", "countryColumn", 100),
        ("name", "customerNameColumn", 255),
        ("email", "customerEmailColumn", 255),
        ("source_segment", "segmentColumn", 50),
        ("product_name", "productColumn", 255),
    ):
        src_col = _mapping_field(mapping, map_key)
        if src_col:
            val = df_raw[src_col].astype(str).str.strip()
            val = val.where(df_raw[src_col].notna() & (val != "") & (val.str.lower() != "nan"))
            work[target_col] = val.str.slice(0, max_len)
        else:
            work[target_col] = None

    dropped_missing_customer = int(work["customer_id"].isna().sum())
    dropped_invalid_date = int(work["invoice_date"].isna().sum())
    dropped_invalid_amount = int((~np.isfinite(work["line_revenue"].fillna(np.nan))).sum())
    return work, dropped_missing_customer, dropped_invalid_date, dropped_invalid_amount


def clean_csv_transactions(
    df_raw: pd.DataFrame,
    mapping: Any,
    *,
    date_format: DateFormatOption = "auto",
    decimal_separator: DecimalSeparatorOption = ".",
    preserve_repeated_lines: bool = False,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Apply the shared cleaning policy to a mapped user CSV dataframe."""
    work, dropped_missing_customer, dropped_invalid_date, dropped_invalid_amount = (
        _prepare_csv_workframe(
            df_raw,
            mapping,
            date_format=date_format,
            decimal_separator=decimal_separator,
        )
    )
    raw_count = int(len(df_raw))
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
    dup_count = 0 if preserve_repeated_lines else int(dup_mask.sum())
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


_CURRENCY_HEADER_ALIASES = frozenset(
    {"currency", "currency_code", "curr", "ccy", "iso_currency", "order_currency"}
)
_CURRENCY_SYMBOLS: Dict[str, str] = {
    "£": "GBP",
    "$": "USD",
    "€": "EUR",
    "¥": "JPY",
    "₹": "INR",
}


def _detect_currency_mix(
    df_raw: pd.DataFrame,
    mapping: Any,
    raw_amt_col: Optional[str],
) -> Optional[Dict[str, str]]:
    """Detect mixed currencies in an explicit/inferred currency column or amount symbols."""
    currency_col = _mapping_field(mapping, "currencyColumn")
    if not currency_col:
        for col in df_raw.columns:
            norm = re.sub(r"[\s\-]+", "_", str(col).strip().lower())
            if norm in _CURRENCY_HEADER_ALIASES:
                currency_col = col
                break

    if currency_col and currency_col in df_raw.columns:
        raw_vals = df_raw[currency_col].dropna().astype(str).str.strip().str.upper()
        codes = [
            val
            for val in dict.fromkeys(raw_vals.tolist())
            if val not in {"", "NAN", "NONE", "NULL", "N/A", "NA"}
        ]
        if len(codes) > 1:
            preview = ", ".join(codes[:5])
            suffix = "…" if len(codes) > 5 else ""
            return {
                "status": "warn",
                "metric": f"{len(codes)} currencies ({', '.join(codes[:3])}{'…' if len(codes) > 3 else ''})",
                "message": (
                    f"Mixed currencies detected in '{currency_col}' ({preview}{suffix}). "
                    "Amounts are not automatically converted — split or convert currencies before training."
                ),
            }
        if len(codes) == 1:
            return {
                "status": "pass",
                "metric": f"Single ({codes[0]})",
                "message": f"All rows in '{currency_col}' use {codes[0]}.",
            }

    if raw_amt_col and raw_amt_col in df_raw.columns:
        sample_series = df_raw[raw_amt_col].dropna().astype(str)
        joined = "\n".join(sample_series.tolist())
        found_symbols = [
            f"{sym} ({code})"
            for sym, code in _CURRENCY_SYMBOLS.items()
            if sym in joined
        ]
        if len(found_symbols) > 1:
            return {
                "status": "warn",
                "metric": f"{len(found_symbols)} currency symbols",
                "message": (
                    f"Mixed currency symbols detected in '{raw_amt_col}' ({', '.join(found_symbols)}). "
                    "Amounts are not automatically converted — verify all rows share one currency."
                ),
            }

    return None


def validate_csv_transactions(
    df_raw: pd.DataFrame,
    mapping: Any,
    *,
    date_format: DateFormatOption = "auto",
    decimal_separator: DecimalSeparatorOption = ".",
    horizon_days: int = 90,
) -> Dict[str, Any]:
    """Build a structured Pass/Warn/Fail validation report plus 5-row date/amount previews."""
    checks: List[Dict[str, Any]] = []
    raw_count = int(len(df_raw))
    checks.append(
        {
            "key": "rows",
            "label": "Row count",
            "status": "fail" if raw_count == 0 or raw_count > MAX_UPLOAD_ROWS else "pass",
            "metric": f"{raw_count:,} rows",
            "message": (
                "No data rows found."
                if raw_count == 0
                else f"Exceeds {MAX_UPLOAD_ROWS:,} row limit."
                if raw_count > MAX_UPLOAD_ROWS
                else f"{raw_count:,} rows ready to inspect."
            ),
        }
    )

    date_samples: List[Dict[str, Optional[str]]] = []
    amount_samples: List[Dict[str, Optional[str]]] = []

    try:
        work, dropped_cust, dropped_date, dropped_amt = _prepare_csv_workframe(
            df_raw,
            mapping,
            date_format=date_format,
            decimal_separator=decimal_separator,
        )
    except ValueError as exc:
        checks.append(
            {
                "key": "mapping",
                "label": "Required columns",
                "status": "fail",
                "metric": "Incomplete mapping",
                "message": str(exc),
            }
        )
        return {
            "verdict": "fail",
            "checks": checks,
            "dateSamples": date_samples,
            "amountSamples": amount_samples,
            "cleanRows": 0,
            "rawRows": raw_count,
            "customerCount": 0,
        }

    cust_empty_rate = dropped_cust / max(raw_count, 1)
    distinct_cust = int(work["customer_id"].dropna().nunique())
    cust_status = "fail" if cust_empty_rate > 0.95 else ("warn" if distinct_cust == raw_count and raw_count > 20 else "pass")
    checks.append(
        {
            "key": "customer_id",
            "label": "Customer ID column",
            "status": cust_status,
            "metric": f"{distinct_cust:,} customers",
            "message": (
                "More than 95% of Customer IDs are empty."
                if cust_status == "fail"
                else "Almost every row has a different Customer ID — verify this column is not an Order ID."
                if cust_status == "warn"
                else f"Found {distinct_cust:,} distinct buyer IDs."
            ),
        }
    )

    date_col = _mapping_field(mapping, "invoiceDate")
    date_readable_rate = 1.0 - (dropped_date / max(raw_count, 1))
    ambiguous_slash_dates = bool(
        date_format == "auto"
        and df_raw[date_col].astype(str).str.contains(r"^\d{1,2}/\d{1,2}/\d{2,4}").any()
    )
    date_status = (
        "fail"
        if date_readable_rate < 0.80
        else ("warn" if date_readable_rate < 0.98 or ambiguous_slash_dates else "pass")
    )
    for raw_val, parsed_val in list(zip(df_raw[date_col], work["invoice_date"]))[:5]:
        date_samples.append(
            {
                "raw": None if pd.isna(raw_val) else str(raw_val),
                "parsed": None if pd.isna(parsed_val) else pd.Timestamp(parsed_val).date().isoformat(),
            }
        )
    checks.append(
        {
            "key": "dates",
            "label": "Order dates",
            "status": date_status,
            "metric": f"{date_readable_rate * 100:.1f}% readable",
            "message": (
                "Under 80% of dates could be read — try Day-first or Month-first format."
                if date_status == "fail"
                else "Slash dates look ambiguous in Auto mode — confirm the 5-row date preview matches your file."
                if ambiguous_slash_dates
                else f"{dropped_date:,} dates could not be parsed and will be skipped."
                if date_status == "warn"
                else "All sampled dates parsed cleanly."
            ),
        }
    )

    amount_mode = _mapping_field(mapping, "amountMode", "line_total")
    raw_amt_col = (
        _mapping_field(mapping, "amountColumn")
        if amount_mode == "line_total"
        else _mapping_field(mapping, "unitPriceColumn")
    )
    amt_readable_rate = 1.0 - (dropped_amt / max(raw_count, 1))
    decimal_comma_suspected = bool(
        decimal_separator == "."
        and raw_amt_col
        and df_raw[raw_amt_col].astype(str).str.contains(r"^\s*-?\d+,\d{2}\s*$").any()
    )
    amt_status = (
        "fail"
        if amt_readable_rate < 0.80
        else ("warn" if amt_readable_rate < 0.98 or decimal_comma_suspected else "pass")
    )
    if raw_amt_col:
        for raw_val, parsed_val in list(zip(df_raw[raw_amt_col], work["line_revenue"]))[:5]:
            amount_samples.append(
                {
                    "raw": None if pd.isna(raw_val) else str(raw_val),
                    "parsed": (
                        None
                        if parsed_val is None or pd.isna(parsed_val) or not np.isfinite(parsed_val)
                        else f"{float(parsed_val):.2f}"
                    ),
                }
            )
    checks.append(
        {
            "key": "amounts",
            "label": "Order amounts",
            "status": amt_status,
            "metric": f"{amt_readable_rate * 100:.1f}% numeric",
            "message": (
                "Under 80% of amounts look numeric — check your column mapping or decimal separator."
                if amt_status == "fail"
                else "Amounts like 12,50 look like decimal commas — switch Decimal separator to Comma if needed."
                if decimal_comma_suspected
                else f"{dropped_amt:,} non-numeric rows will be dropped."
                if amt_status == "warn"
                else "Amounts parsed cleanly (including returns if negative)."
            ),
        }
    )

    valid_mask = (
        work["customer_id"].notna()
        & work["invoice_date"].notna()
        & work["line_revenue"].notna()
        & np.isfinite(work["line_revenue"])
    )
    clean_preview = work.loc[valid_mask]
    clean_rows = int(len(clean_preview))
    dropped_share = 1.0 - (clean_rows / max(raw_count, 1))
    drop_status = "fail" if clean_rows == 0 or dropped_share > 0.50 else ("warn" if dropped_share > 0.20 else "pass")
    checks.append(
        {
            "key": "rows_dropped",
            "label": "Usable rows",
            "status": drop_status,
            "metric": f"{clean_rows:,} / {raw_count:,} kept",
            "message": (
                "Over 50% of rows (or all rows) would be removed after cleaning."
                if drop_status == "fail"
                else f"{dropped_share * 100:.1f}% of rows have missing IDs, dates, or amounts and will be removed."
                if drop_status == "warn"
                else f"{clean_rows:,} usable transaction rows ready for training."
            ),
        }
    )

    span_days = 0
    if clean_rows > 0:
        span_days = int(
            (clean_preview["invoice_date"].max() - clean_preview["invoice_date"].min()).days
        )
    history_status = "warn" if clean_rows > 0 and span_days < max(365, horizon_days * 2) else "pass"
    checks.append(
        {
            "key": "fitness",
            "label": "Dataset size & history",
            "status": "warn" if distinct_cust < 500 or history_status == "warn" else "pass",
            "metric": f"{distinct_cust:,} buyers · {span_days}d span",
            "message": (
                f"Small dataset or short history ({distinct_cust:,} buyers, {span_days} days) — treat forecasts as indicative only."
                if distinct_cust < 500 or history_status == "warn"
                else "Cohort size and date span support out-of-time validation."
            ),
        }
    )

    currency_mix = _detect_currency_mix(df_raw, mapping, raw_amt_col)
    if currency_mix is not None:
        checks.append(
            {
                "key": "currency_mix",
                "label": "Currency consistency",
                "status": currency_mix["status"],
                "metric": currency_mix["metric"],
                "message": currency_mix["message"],
            }
        )

    statuses = {check["status"] for check in checks}
    verdict = "fail" if "fail" in statuses else ("warn" if "warn" in statuses else "pass")
    return {
        "verdict": verdict,
        "checks": checks,
        "dateSamples": date_samples,
        "amountSamples": amount_samples,
        "cleanRows": clean_rows,
        "rawRows": raw_count,
        "customerCount": distinct_cust,
    }
