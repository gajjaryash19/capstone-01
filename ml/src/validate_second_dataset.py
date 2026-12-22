"""Validate clv_core on a second distinct non-UK specialty/B2B retail dataset (F-46)."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from clv_core.cleaning import clean_csv_transactions  # noqa: E402
from clv_core.models import train_and_predict_clv  # noqa: E402


def build_second_retail_dataset(seed: int = 109) -> pd.DataFrame:
    """Generate a non-UK EUR B2B/subscription specialty shop dataset with distinct cadence."""
    rng = np.random.default_rng(seed)
    start = pd.Timestamp("2024-01-05")
    end = pd.Timestamp("2025-12-20")
    rows = []

    for idx in range(1, 121):
        cid = f"EU-B2B-{idx:04d}"
        country = "Germany" if idx % 3 == 0 else ("France" if idx % 3 == 1 else "Netherlands")
        cadence_days = int(rng.choice([21, 35, 48, 65]))
        base_order = float(rng.uniform(85.0, 420.0))
        churned = idx % 5 == 0
        stop_date = start + pd.Timedelta(days=int(rng.integers(180, 420))) if churned else end

        cur = start + pd.Timedelta(days=int(rng.integers(0, 40)))
        step = 0
        while cur <= stop_date:
            amt = max(15.0, base_order * float(rng.uniform(0.8, 1.25)))
            rows.append(
                {
                    "buyer_id": cid,
                    "order_dt": cur.date().isoformat(),
                    "order_ref": f"ORD-{idx}-{step}",
                    "net_eur": f"{amt:.2f}",
                    "market": country,
                }
            )
            if idx % 8 == 0 and step % 3 == 1:
                rows.append(
                    {
                        "buyer_id": cid,
                        "order_dt": (cur + pd.Timedelta(days=4)).date().isoformat(),
                        "order_ref": f"C-ORD-{idx}-{step}",
                        "net_eur": f"-{amt * 0.2:.2f}",
                        "market": country,
                    }
                )
            cur += pd.Timedelta(days=max(10, cadence_days + int(rng.integers(-6, 7))))
            step += 1

    return pd.DataFrame(rows)


def run_validation(
    source: Path | None = None, mapping: dict | None = None, *, synthetic_input: bool = False
) -> dict:
    if (source is None) != (mapping is None):
        raise ValueError("Supply both a CSV and a column mapping.")
    raw = (pd.read_csv(source, dtype=str, keep_default_na=False, encoding="utf-8-sig")
           if source is not None else build_second_retail_dataset())
    if source is None:
        mapping = {
            "customerId": "buyer_id",
            "invoiceDate": "order_dt",
            "invoiceId": "order_ref",
            "amountMode": "line_total",
            "amountColumn": "net_eur",
            "countryColumn": "market",
        }
    clean, notes = clean_csv_transactions(raw, mapping)
    snap, pred_series, eval_records, meta = train_and_predict_clv(clean, horizon_days=90)
    test_metrics = {
        rec["metric_name"]: round(float(rec["metric_value"]), 2)
        for rec in eval_records
        if rec["split_name"] == "test" and rec["metric_name"].endswith(".MAE")
    }
    return {
        "dataset": "External CSV" if source else "Synthetic EU B2B Specialty Store (EUR)",
        "synthetic": source is None or synthetic_input,
        "provenance": (
            "generated" if source is None else
            "declared_synthetic" if synthetic_input else "external_unverified"
        ),
        "rolling_windows": meta["diagnostics"].get("rollingWindows", []),
        "raw_rows": notes["raw_rows"],
        "clean_rows": notes["clean_rows"],
        "customers": int(len(snap)),
        "evaluation_mode": meta["evaluation_mode"],
        "test_mae_by_model": test_metrics,
        "spearman_rank": meta["diagnostics"].get("spearmanRank"),
        "interval_coverage_80": meta["diagnostics"].get("intervalCoverage80"),
        "predicted_total": round(float(pred_series.sum()), 2),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path)
    parser.add_argument("--mapping", type=Path, help="JSON upload mapping file")
    parser.add_argument("--synthetic-input", action="store_true", help="Label an external simulation")
    args = parser.parse_args()
    if bool(args.input) != bool(args.mapping):
        parser.error("Supply both --input and --mapping or neither for the synthetic check.")
    columns = json.loads(args.mapping.read_text(encoding="utf-8-sig")) if args.mapping else None
    result = run_validation(args.input, columns, synthetic_input=args.synthetic_input)
    print(json.dumps(result, indent=2, allow_nan=False))
    if args.input and not result["test_mae_by_model"]:
        parser.error("No observed test metrics. Supply more history and repeat buyers.")
