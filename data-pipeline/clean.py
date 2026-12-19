"""Step 1 (M2-01 / M2-02): load the raw workbook, profile it, clean it.

Usage (from the repository root):
    python data-pipeline/clean.py
    python data-pipeline/clean.py --input path/to/online_retail_II.xlsx

Outputs:
    data/processed/clean_lines.csv.gz        cleaned line items (not committed)
    docs/data/data_quality_report.md         counts + revenue impact of each rule
    docs/data/data_quality_report.csv        same numbers, machine readable

The raw file is never modified.
"""
import argparse
import gc
import importlib.util
import sys

import pandas as pd

import config


def signed_line_revenue(quantity, unit_price, is_cancellation):
    """Calculate signed line revenue, forcing cancellation invoices non-positive."""
    amount = quantity * unit_price
    if isinstance(amount, pd.Series):
        return amount.where(~is_cancellation, -amount.abs())
    return -abs(amount) if bool(is_cancellation) else amount


def load_raw(path):
    """Read every worksheet of the workbook sequentially and stack them (keeps the sheet name)."""
    engine = "calamine" if importlib.util.find_spec("python_calamine") is not None else None
    frames = []
    with pd.ExcelFile(path, engine=engine) as workbook:
        for name in workbook.sheet_names:
            df = workbook.parse(name).rename(columns=config.COLUMN_RENAMES)
            df["source_sheet"] = name
            # Excel row numbers include the header row and make audit findings traceable.
            df["source_row_number"] = range(2, len(df) + 2)
            frames.append(df)
    raw = pd.concat(frames, ignore_index=True)
    del frames
    gc.collect()
    required = {"invoice", "stock_code", "quantity", "invoice_date", "unit_price", "customer_id", "country"}
    missing = required - set(raw.columns)
    if missing:
        raise ValueError(f"Workbook is missing expected columns: {sorted(missing)}")
    raw["invoice"] = raw["invoice"].astype(str).str.strip()
    raw["stock_code"] = raw["stock_code"].astype(str).str.strip()
    raw["invoice_date"] = pd.to_datetime(raw["invoice_date"])
    raw["is_cancellation"] = raw["invoice"].str.upper().str.startswith("C")
    source_line_revenue = raw["quantity"] * raw["unit_price"]
    raw["cancellation_sign_adjusted"] = raw["is_cancellation"] & (source_line_revenue > 0)
    # Cancellation invoices are signed reductions even if the source quantity
    # is unexpectedly positive. Negative non-cancellation quantities stay signed.
    raw["line_revenue"] = signed_line_revenue(
        raw["quantity"], raw["unit_price"], raw["is_cancellation"]
    )
    return raw


def _rule_row(rule, mask, df):
    """Count rows and revenue touched by one cleaning rule."""
    return {
        "rule": rule,
        "rows": int(mask.sum()),
        "pct_of_rows": round(100 * mask.mean(), 3),
        "revenue_gbp": round(float(df.loc[mask, "line_revenue"].sum()), 2),
    }


def profile_and_clean(raw):
    """Apply the cleaning policy. Returns (clean_lines, report_dataframe)."""
    df = raw
    rules = []

    rules.append(_rule_row("TOTAL raw rows", pd.Series(True, index=df.index), df))
    rules.append(_rule_row("Missing Customer ID (excluded: cannot be assigned)", df["customer_id"].isna(), df))
    rules.append(_rule_row("Cancellation invoices (invoice starts with C) [kept with signed line revenue]", df["is_cancellation"], df))
    if "cancellation_sign_adjusted" in df:
        rules.append(_rule_row("Positive cancellation line signs normalized to negative", df["cancellation_sign_adjusted"], df))
    rules.append(_rule_row("Negative quantity [KEPT if price > 0, else dropped]", df["quantity"] < 0, df))
    rules.append(_rule_row("Zero quantity [kept if other rules pass]", df["quantity"] == 0, df))
    rules.append(_rule_row("Unit price <= 0 (excluded: free/adjustment lines)", df["unit_price"] <= 0, df))
    rules.append(_rule_row("Negative unit price (excluded from customer outputs)", df["unit_price"] < 0, df))
    rules.append(_rule_row("Zero unit price (excluded from customer outputs)", df["unit_price"] == 0, df))
    non_product = df["stock_code"].str.upper().isin(config.NON_PRODUCT_STOCK_CODES)
    rules.append(_rule_row("Non-product stock codes (postage, fees, adjustments) (excluded)", non_product, df))
    # A repeated invoice/SKU alone is not a duplicate. Include all source business
    # fields, while excluding worksheet/row provenance, to avoid deleting valid lines.
    exact_line_fields = [
        "invoice", "stock_code", "description", "quantity", "invoice_date",
        "unit_price", "customer_id", "country",
    ]
    duplicate_within_sheet = df.duplicated(subset=exact_line_fields + ["source_sheet"], keep="first")
    duplicate_all = df.duplicated(subset=exact_line_fields, keep="first")
    # Classify within-sheet repeats first and retain them for the primary run;
    # exclude a repeat only when it is a cross-sheet copy rather than an
    # additional copy already repeated within that source worksheet.
    duplicate_cross_sheet = duplicate_all & ~duplicate_within_sheet
    rules.append(_rule_row("Exact duplicate rows within worksheet (retained; sensitivity scenario)", duplicate_within_sheet, df))
    rules.append(_rule_row("Exact duplicate line overlaps across worksheets (excluded)", duplicate_cross_sheet, df))
    repeated_invoice_product = df.duplicated(subset=["invoice", "stock_code"], keep="first")
    rules.append(_rule_row("Excess rows for repeated invoice + stock code (diagnostic only; not an exclusion)", repeated_invoice_product, df))
    repeated_pair_sizes = df.groupby(["invoice", "stock_code"], dropna=False).size()

    # --- apply the policy (order does not matter; each rule is independent) ---
    keep = (
        df["customer_id"].notna()
        & (df["unit_price"] > 0)
        & ~non_product
        & ~duplicate_cross_sheet
    )
    clean = df.loc[keep].copy()
    clean["customer_id"] = clean["customer_id"].astype("int64")
    rules.append(_rule_row("ROWS KEPT after cleaning", pd.Series(True, index=clean.index), clean))

    # per-year view, as the M2-01 guide asks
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


def to_md(df, index=False):
    """Tiny markdown-table writer (avoids needing the optional `tabulate` package)."""
    if index:
        df = df.reset_index()
    cols = [str(c) for c in df.columns]
    rows = ["| " + " | ".join(cols) + " |", "|" + "|".join("---" for _ in cols) + "|"]
    for rec in df.itertuples(index=False):
        rows.append("| " + " | ".join(str(v) for v in rec) + " |")
    return "\n".join(rows)


def write_report(report):
    config.DOCS_DATA_DIR.mkdir(parents=True, exist_ok=True)
    report.to_csv(config.DOCS_DATA_DIR / "data_quality_report.csv", index=False)
    lo, hi = report.attrs["date_range"]
    lines = [
        "# Data quality report (generated by data-pipeline/clean.py)",
        "",
        "Source: Chen, D. (2012). Online Retail II. UCI Machine Learning Repository. "
        "https://doi.org/10.24432/C5CG6D (CC BY 4.0). Currency: GBP. Raw file is unchanged.",
        "",
        "- Cleaning policy: M2 proposal; pending M1/M3 approval.",
        f"- Date range: {lo} to {hi}",
        f"- Rows per worksheet: {report.attrs['sheet_rows']}",
        f"- Customers after cleaning: {report.attrs['clean_customers']}",
        f"- Invoices after cleaning: {report.attrs['clean_invoices']}",
        "",
        "## By worksheet (raw rows)",
        "",
        to_md(report.attrs["by_sheet"].round(2), index=True),
        "",
        "## Rule impact",
        "Rules overlap (one row can break several), so rule counts do not add up to the total.",
        f"Repeated invoice + stock-code groups with more than one row: {report.attrs['repeated_invoice_product_groups']} (diagnostic; these are not automatically duplicates).",
        "",
        to_md(report),
        "",
        "## By calendar year (raw data)",
        "",
        to_md(report.attrs["by_year"].round(2), index=True),
        "",
    ]
    (config.DOCS_DATA_DIR / "data_quality_report.md").write_text("\n".join(lines), encoding="utf-8")


def write_data_dictionary():
    """Write the source-field meanings used by the cleaning and feature steps."""
    rows = [
        ("Invoice", "identifier", "Invoice reference; a leading C marks a cancellation", "Order grouping; cancellation flag"),
        ("StockCode", "identifier", "Product/service code", "Non-product exclusion policy"),
        ("Description", "text", "Product description", "Retained for traceability; not a model feature"),
        ("Quantity", "integer", "Units on the invoice line", "Signed line revenue and audit flags"),
        ("InvoiceDate", "datetime", "Invoice timestamp", "Cutoff, recency, tenure, and target windows"),
        ("Price", "GBP per unit", "Unit price", "Signed line revenue: Quantity x Price"),
        ("Customer ID", "nullable identifier", "Source customer identifier", "Customer grouping; missing values are not imputed"),
        ("Country", "text", "Country recorded on the transaction", "Audit and source context"),
        ("source_sheet", "text", "Original worksheet name", "Source traceability"),
        ("source_row_number", "integer", "Excel row number including header", "Source traceability"),
        ("line_revenue", "GBP", "Quantity x Price, preserving sign", "Customer metrics and 90-day target"),
        ("is_cancellation", "boolean", "Invoice reference begins with C", "Excludes cancellation invoices from order frequency"),
        ("cancellation_sign_adjusted", "boolean", "True when a positive source amount on a C invoice was normalized to negative", "Cleaning audit only"),
    ]
    pd.DataFrame(rows, columns=["field", "type_or_unit", "meaning", "pipeline_use"]).to_csv(
        config.DOCS_DATA_DIR / "data_dictionary.csv", index=False
    )


def main(argv=None):
    parser = argparse.ArgumentParser(description="Profile and clean the UCI Online Retail II workbook.")
    parser.add_argument("--input", default=str(config.RAW_XLSX), help="path to online_retail_II.xlsx")
    args = parser.parse_args(argv)

    print(f"Reading {args.input} (this takes a few minutes for the 44 MB workbook)...")
    raw = load_raw(args.input)
    clean, report = profile_and_clean(raw)

    config.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    clean.to_csv(config.CLEAN_LINES_CSV, index=False)
    if importlib.util.find_spec("pyarrow") is not None or importlib.util.find_spec("fastparquet") is not None:
        clean.to_parquet(config.CLEAN_LINES_PARQUET, index=False)
    write_report(report)
    write_data_dictionary()
    print(report.to_string(index=False))
    print(f"\nSaved {len(clean):,} clean rows -> {config.CLEAN_LINES_CSV}")
    print(f"Saved report -> {config.DOCS_DATA_DIR / 'data_quality_report.md'}")


if __name__ == "__main__":
    sys.exit(main())
