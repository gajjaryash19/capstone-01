"""Conservative file intake for private, offline 90-day experiments."""
from __future__ import annotations

import csv
import hashlib
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

from clv_core.cleaning import (
    MAX_UPLOAD_ROWS, clean_csv_transactions, normalize_customer_ids,
    parse_datetime_series, parse_numeric_series,
)

ALIASES = {
    "customerId": "customerid clientid buyerid userid customernumber customercode custcode",
    "invoiceId": "invoiceno invoice invoiceid orderid transactionid billno receiptid ordernumber basketid orderref",
    "invoiceDate": "invoicedate orderdate transactiondate purchasedate createdat date shopdate orderdt",
    "quantityColumn": "quantity qty units unitssold orderquantity",
    "unitPriceColumn": "unitprice itemprice sellingprice",
    "amountColumn": "revenue totalamount sales linetotal totalprice transactionamount netamount spend amount",
    "productColumn": "stockcode productid sku itemcode productcode prodcode",
    "countryColumn": "country customercountry",
    "currencyColumn": "currency currencycode isocurrency ccy",
}
SCIENCE = r"[+-]?\d+(?:\.\d+)?[eE][+-]?\d+"
MONEY = {"£": "GBP", "€": "EUR", "₹": "INR"}
REQUIRED = ["customer_id", "invoice", "invoice_date", "line_revenue"]
FIELDS = REQUIRED + ["is_cancellation", "product_name", "country"]


def file_hash(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def fingerprint(frame):
    # Preserve multiplicities but ignore input ordering and CSV quoting.
    columns = sorted(frame.columns)
    data = frame[columns].sort_values(columns, ignore_index=True)
    digest = hashlib.sha256()
    for start in range(0, max(len(data), 1), 10000):
        digest.update(data.iloc[start:start + 10000].to_csv(
            index=False, header=start == 0, lineterminator="\n"
        ).encode())
    return digest.hexdigest()


def key(name):
    return re.sub("[^a-z0-9]", "", name.lower())


def read_source(path: Path, options: dict):
    kind = path.suffix.lower().lstrip(".")
    info = {"format": kind}
    header = options.get("header", 0)
    if kind in ("csv", "tsv"):
        with path.open("rb") as stream:
            prefix = stream.read(65536)
        if not prefix:
            raise ValueError("Empty file")
        encoding = options.get("encoding") or (
            "utf-16" if prefix.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
        )
        try:
            with path.open(encoding=encoding) as stream:
                sample = stream.read(65536)
        except UnicodeDecodeError:
            if "encoding" in options:
                raise
            encoding = "cp1252"
            sample = prefix.decode(encoding)
        if "header" not in options:
            for n, line in enumerate(sample.splitlines()[:20]):
                if any(key(cell.strip('"')) in ALIASES["customerId"].split()
                       for cell in re.split("[,;\t|]", line)):
                    header = n
                    break
        line = sample.splitlines()[header] if header < len(sample.splitlines()) else ""
        delimiter = options.get("delimiter") or ("\t" if kind == "tsv" else
                    max(",;\t|", key=line.count))
        names = next(csv.reader([line], delimiter=delimiter))
        if len(set(names)) != len(names):
            raise ValueError("Duplicate column headers")
        info.update(encoding=encoding, delimiter=delimiter, header_row=header + 1)
        df = pd.read_csv(path, dtype=str, keep_default_na=False, encoding=encoding,
                         sep=delimiter, skiprows=header, skip_blank_lines=False)
    elif kind in ("xlsx", "xls"):
        with pd.ExcelFile(path) as book:
            if len(book.sheet_names) != 1 and "sheet" not in options:
                raise ValueError("Select one worksheet using sheet in the mapping")
            sheet = options.get("sheet", book.sheet_names[0])
            info.update(sheet=sheet, header_row=header + 1)
            df = pd.read_excel(book, sheet_name=sheet, dtype=str, keep_default_na=False, header=header)
    elif kind == "json":
        records = json.loads(path.read_text(encoding="utf-8-sig"), parse_float=str)
        if not isinstance(records, list) or not all(isinstance(row, dict) for row in records):
            raise ValueError("Expected a JSON array of records")
        df = pd.DataFrame(records)
    elif kind == "parquet":
        df = pd.read_parquet(path)
    else:
        raise ValueError("Expected CSV, TSV, XLSX, XLS, JSON or Parquet")
    df.columns = [str(c).strip() for c in df.columns]
    if not df.columns.is_unique:
        raise ValueError("Duplicate column headers")
    return df.astype("string").fillna(""), info


def infer_mapping(columns, options):
    mapping = {}
    for field, names in ALIASES.items():
        matches = [c for c in columns if key(c) in names.split()]
        if field in options:
            if options[field] not in columns:
                raise ValueError(f"Missing mapped column for {field}")
            mapping[field] = options[field]
        elif len(matches) == 1:
            mapping[field] = matches[0]
        elif len(matches) > 1 and field not in ("countryColumn", "productColumn"):
            raise ValueError(f"Ambiguous {field}. Supply a mapping.")
    if len(set(mapping.values())) != len(mapping):
        raise ValueError("Each mapped field requires a different source column")
    mode = options.get("amountMode")
    if mode is None:
        if "amountColumn" in mapping:
            mode = "line_total"
        elif {"quantityColumn", "unitPriceColumn"} <= mapping.keys():
            mode = "quantity_x_price"
    if mode not in (None, "line_total", "quantity_x_price"):
        raise ValueError("Invalid amountMode")
    mapping["amountMode"] = mode
    return mapping


def profile(raw):
    missing, types, ranges, spaces = {}, {}, {}, {}
    for col, series in raw.items():
        stripped = series.str.strip()
        spaces[col] = int((series != stripped).sum())
        values = stripped[stripped != ""]
        missing[col] = len(raw) - len(values)
        if key(col) in ALIASES["invoiceDate"].split():
            types[col] = "date"
        elif key(col) in ("sfnnd", "spend") or (
            key(col) in ALIASES["quantityColumn"].split() + ALIASES["unitPriceColumn"].split()
            + ALIASES["amountColumn"].split()
        ):
            nums = pd.to_numeric(values, errors="coerce")
            finite = nums[np.isfinite(nums)]
            types[col] = "numeric candidate"
            ranges[col] = {"invalid": len(values) - len(finite), "negative": int((finite < 0).sum()),
                           "zero": int((finite == 0).sum())}
            if len(finite):
                ranges[col].update(min=float(finite.min()), max=float(finite.max()),
                                   p99=float(finite.quantile(.99)))
        else:
            types[col] = "text"
    return {"raw_rows": len(raw), "columns": types, "missing_before": missing,
            "whitespace": spaces, "numeric_profile": ranges,
            "exact_duplicates": int(raw.duplicated().sum()), "duplicates_removed": 0}


def prepare(raw, options):
    report = profile(raw)
    mapping = infer_mapping(raw.columns, options)
    reasons = []
    report.update(mapping=mapping, blockers=reasons)
    data = raw.copy()
    remaining = pd.Series(True, index=data.index)
    rejected = {}

    def reject(reason, mask):
        rejected[reason] = int((remaining & mask).sum())
        remaining.loc[mask] = False

    def field(name):
        if name not in mapping:
            reasons.append(f"Missing {name}")
            return pd.Series("", index=data.index, dtype="string")
        return data[mapping[name]].str.strip()

    buyers = field("customerId")
    ids = normalize_customer_ids(buyers)
    bad = ids.isna() | (buyers.str.len() > 64) | buyers.str.fullmatch(SCIENCE)
    report["identified_customers"] = int(buyers[~bad].nunique())
    reject("invalid_customer", bad)
    dates = field("invoiceDate")
    ordering = options.get("dateFormat", "auto")
    if ordering not in ("auto", "day_first", "month_first"):
        raise ValueError("Invalid dateFormat")
    if dates.str.fullmatch(r"\d{8}").all():
        parsed = pd.to_datetime(dates, format="%Y%m%d", errors="coerce")
        report["date_format"] = "%Y%m%d"
    else:
        if ordering == "auto" and dates.str.match(r"^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}").any():
            reasons.append("Confirm day_first or month_first in dateFormat")
        parsed = parse_datetime_series(dates, date_format=ordering)
        report["date_format"] = ordering
    report["invalid_dates"] = int(parsed.isna().sum())
    reject("invalid_date", parsed.isna())
    if parsed.notna().any():
        report.update(date_min=str(parsed.min().date()), date_max=str(parsed.max().date()),
                      days_observed=int(parsed.dt.normalize().nunique()),
                      daily_rows=parsed.dt.strftime("%Y-%m-%d").value_counts().sort_index().to_dict())
        report["multi_day_customers"] = int((parsed.dt.normalize().groupby(ids).nunique() > 1).sum())
    invoice = field("invoiceId")
    invalid = invoice.str.lower().isin(("", "nan", "null", "none", "na")) | invoice.str.fullmatch(SCIENCE)
    report.update(distinct_invoice_strings=int(invoice.nunique()), invalid_invoices=int(invalid.sum()))
    if invoice.str.fullmatch(SCIENCE).any():
        reasons.append("Scientific notation invoice identifiers require a lossless source export")
    reject("invalid_invoice", invalid)
    if "STORE_CODE" in raw:
        report["store_codes"] = int(raw.STORE_CODE.nunique())
        if report["store_codes"] > 1 and options.get("sharedStoreNamespace") is not True:
            reasons.append("Multiple stores require confirmed shared IDs and business scope")
        report["multi_store_customers"] = int((raw.STORE_CODE.groupby(ids).nunique() > 1).sum())

    codes = set()
    if "currencyColumn" in mapping:
        codes.update(field("currencyColumn").str.upper().unique())
    if options.get("currency"):
        codes.add(options["currency"].strip().upper())
    mode = mapping["amountMode"]
    sep = options.get("decimalSeparator", ".")
    if sep not in (".", ","):
        raise ValueError("Invalid decimalSeparator")
    if mode:
        amounts = field("amountColumn" if mode == "line_total" else "unitPriceColumn")
        for symbol, code in MONEY.items():
            if amounts.str.contains(symbol, regex=False).any():
                codes.add(code)
        if amounts.str.contains("$", regex=False).any() and not codes.intersection(
            {"USD", "CAD", "AUD", "NZD", "SGD", "HKD"}
        ):
            reasons.append("Dollar sign requires a compatible currency code")
        if amounts.str.contains("¥").any() and not codes.intersection({"CNY", "JPY"}):
            reasons.append("Ambiguous currency symbol")
        if "decimalSeparator" not in options and amounts.str.contains(r",\d{1,2}$").any():
            reasons.append("Confirm the decimalSeparator")
        values = parse_numeric_series(amounts, decimal_separator=sep)
        if mode == "quantity_x_price":
            qty = parse_numeric_series(field("quantityColumn"), decimal_separator=sep)
            reject("invalid_price_or_quantity", (values <= 0) | (qty == 0))
            values = values * qty
        reject("invalid_amount", ~np.isfinite(values.fillna(np.nan).astype(float)))
        if mode == "line_total" and "amountColumn" in mapping and "amountMode" not in options:
            if key(mapping["amountColumn"]) in ("totalamount", "transactionamount", "totalprice"):
                if invoice[remaining].duplicated().any():
                    reasons.append("Confirm line_total grain for repeated invoice totals")
    else:
        reasons.append("No confirmed line total or quantity and unit price")
        reject("unmapped_amount", remaining.copy())
    report["currency"] = next(iter(codes)) if len(codes) == 1 else None
    if len(codes) != 1 or not re.fullmatch("[A-Z]{3}", report["currency"]):
        reasons.append("Unknown, missing or mixed currency")
    if data.empty:
        reasons.append("Empty dataset")
    elif not remaining.any():
        reasons.append("No eligible transaction lines")
    if not reasons:
        data = data.loc[remaining].copy()
        data[mapping["invoiceDate"]] = parsed.loc[remaining].dt.strftime("%Y-%m-%d")
        grouped = data.groupby(mapping["invoiceId"])
        if any((grouped[mapping[col]].nunique() > 1).any() for col in ("customerId", "invoiceDate")):
            reasons.append("Invoice spans multiple customers or dates")
    if reasons:
        reject("quarantined", remaining.copy())
        clean = pd.DataFrame(columns=FIELDS)
    else:
        parts = []
        for i in range(0, len(data), MAX_UPLOAD_ROWS):
            part, _ = clean_csv_transactions(
                data.iloc[i:i + MAX_UPLOAD_ROWS], mapping, decimal_separator=sep,
                preserve_repeated_lines=True,
            )
            part["customer_id"] = buyers.loc[part.index]
            cancel = part.invoice.str.upper().str.startswith("C")
            part.loc[cancel, "line_revenue"] = -part.loc[cancel, "line_revenue"].abs()
            part["is_cancellation"] = cancel | (part.line_revenue < 0)
            parts.append(part[FIELDS])
        clean = pd.concat(parts, ignore_index=True)
        clean["line_revenue"] = clean.line_revenue.astype(float)
        clean[["country", "product_name"]] = clean[["country", "product_name"]].fillna("")
    report.update(clean_rows=len(clean), rejected_rows=len(raw) - len(clean),
                  rejection_counts=rejected, customers=int(clean.customer_id.nunique()),
                  invoices=int(clean.invoice.nunique()), missing_after=clean[REQUIRED].isna().sum().to_dict(),
                  signed_revenue=round(float(clean.line_revenue.sum()), 2) if len(clean) else None,
                  refunds=int(clean.loc[clean.line_revenue < 0, "invoice"].nunique()) if len(clean) else None,
                  cancellations=int(clean.invoice.str.upper().str.startswith("C").groupby(clean.invoice).any().sum())
                  if len(clean) else None)
    if len(clean) + sum(rejected.values()) != len(raw):
        raise ValueError("Input and accepted line totals do not reconcile")
    return clean, report
