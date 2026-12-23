"""Register one private store export and run an isolated Vyora experiment."""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
import tempfile
import uuid
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from clv_core.config import FEATURE_COLUMNS, POLICY_VERSION  # noqa: E402
from intake import file_hash, fingerprint, prepare, read_source  # noqa: E402

DEFAULT_OUTPUT = ROOT / "ml/data/processed/retraining"
VERSION = "intake-v2"


def load_history(folder):
    data = pd.read_csv(folder / "history.csv.gz", dtype=str, keep_default_na=False)
    data["invoice_date"] = pd.to_datetime(data.invoice_date, format="%Y-%m-%d")
    data["line_revenue"] = data.line_revenue.astype(float)
    data["is_cancellation"] = data.is_cancellation.eq("True")
    return data


def reconcile(clean, previous, report):
    report.update(overlap_lines=0, overlapping_dates=False, shared_customers=0,
                  replaced_rows=0, corrected_invoices=0)
    if previous is None or clean.empty:
        return clean
    report["overlapping_dates"] = bool(
        clean.invoice_date.min() <= previous.invoice_date.max()
        and clean.invoice_date.max() >= previous.invoice_date.min()
    )
    report["shared_customers"] = int(clean.loc[clean.customer_id.isin(previous.customer_id), "customer_id"].nunique())
    overlap = clean.invoice.isin(previous.invoice)
    report["new_invoices"] = int(clean.loc[~overlap, "invoice"].nunique())
    report["incoming_mean_line"] = float(clean.line_revenue.mean())
    report["previous_mean_line"] = float(previous.line_revenue.mean())
    report["incoming_refund_share"] = float((clean.line_revenue < 0).mean())
    report["previous_refund_share"] = float((previous.line_revenue < 0).mean())
    if overlap.any():
        old = previous[previous.invoice.isin(clean.invoice)]
        incoming = clean.loc[overlap]
        if fingerprint(old) != fingerprint(incoming):
            keys = ["invoice", "customer_id", "invoice_date"]
            same_keys = fingerprint(old[keys].drop_duplicates()) == fingerprint(incoming[keys].drop_duplicates())
            if report["mode"] != "reconcile" or not same_keys or report["rejected_rows"]:
                report["blockers"].append("Conflicting invoices require confirmed full replacements with stable keys")
                report["new_invoices"] = 0
                return clean.iloc[:0]
            # Compare line multisets, including multiplicity, before replacing a whole invoice.
            counts = old.value_counts(sort=False).sub(incoming.value_counts(sort=False), fill_value=0)
            changed = counts[counts != 0].index.get_level_values("invoice").unique()
            report["corrected_invoices"] = len(changed)
            replace = previous.invoice.isin(changed)
            report["replaced_rows"] = int(replace.sum())
            previous = previous.loc[~replace]
            overlap &= ~clean.invoice.isin(changed)
        report["overlap_lines"] = int(overlap.sum())
    return pd.concat([previous, clean.loc[~overlap]], ignore_index=True)


def assess(history, report):
    if report["blockers"] or history.empty:
        return "E"
    first, last = history.invoice_date.min(), history.invoice_date.max()
    sales = history.loc[~history.is_cancellation]
    repeated = sales.groupby("customer_id").invoice.nunique()
    report.update(history_rows=len(history), history_customers=int(history.customer_id.nunique()),
                  history_start=str(first.date()), history_end=str(last.date()),
                  history_signed_revenue=round(float(history.line_revenue.sum()), 2),
                  repeat_buyers=int((repeated > 1).sum()))
    if (last - first).days < 300:
        report["blockers"].append("Need history plus three observed 90-day windows")
        return "D"
    if history.invoice_date.sort_values().diff().max() >= pd.Timedelta(days=90):
        report["blockers"].append("A full horizon has no records. Verify coverage.")
        return "D"
    if report["repeat_buyers"] < 20:
        report["blockers"].append("Insufficient repeat purchase evidence")
        return "D"
    return "A" if report["previous_rows"] else "B"


def bars(title, values):
    """Use plain-text bars so local reports also render offline without scripts."""
    if not values:
        return []
    scale = max(abs(n) for n in values.values()) or 1
    lines = ["", "## " + title, "", "~~~"]
    for label, number in values.items():
        width = round(abs(number) / scale * 32)
        lines.append(f"{label:28} {number:10.4f}  " + "#" * width)
    return lines + ["~~~"]


def write_report(folder, report):
    (folder / "report.json").write_text(
        json.dumps(report, indent=2, allow_nan=False, default=str), encoding="utf-8"
    )
    lines = ["# Vyora offline intake", "", f"Classification {report['classification']}",
             "", report["decision"], ""]
    lines.extend(f"- {reason}" for reason in report["blockers"])
    lines.extend(["", "| Measure | Result |", "|---|---:|"])
    for metric in ("raw_rows", "clean_rows", "rejected_rows", "exact_duplicates",
                   "invalid_dates", "invalid_invoices", "identified_customers", "date_min", "date_max",
                   "currency", "signed_revenue", "previous_rows", "overlap_lines", "new_rows",
                   "history_rows", "history_customers", "history_signed_revenue"):
        lines.append(f"| {metric} | {report.get(metric) if report.get(metric) is not None else 'Unavailable'} |")
    lines.extend(["", "## Mapping", "", "~~~json", json.dumps(report["mapping"], indent=2), "~~~",
                  "", "## Rejection counts in processing order", ""])
    lines.extend(f"- {k} = {v}" for k, v in report["rejection_counts"].items())
    lines.extend(["", "## Evaluation", "", report.get("comparison_note", "No eligible matched holdout."),
                  "", "| Metric | Previous | Candidate | Improvement % |",
                  "|---|---:|---:|---:|"])
    for metric in ("MAE", "RMSE", "R2", "Bias", "Spearman"):
        row = report.get("comparison", {}).get(metric, {})
        lines.append(f"| {metric} | {row.get('previous', 'N/A')} | "
                     f"{report.get('test', {}).get(metric, 'N/A')} | {row.get('improvement_pct', 'N/A')} |")
    if len(report.get("daily_rows", {})) <= 31:
        lines.extend(bars("Daily raw line counts", report.get("daily_rows")))
    if report["trained"]:
        diagnostics = report["diagnostics"]
        lines.extend(bars("Test MAE", {
            r["metric_name"][:-4]: r["metric_value"] for r in report["evaluation"]
            if r["split_name"] == "test" and r["metric_name"].endswith(".MAE")
        }))
        lines.extend(bars("MAE by forecast window", {
            r["window"]: r["mae"] for r in diagnostics["rollingWindows"]
        }))
        lines.extend(bars("Permutation importance (bars show magnitude)", {
            r["feature"]: r["importance"] for r in diagnostics["permutationImportance"]
        }))
        lines.extend(bars("Cumulative share of signed sales", {
            f"Top {10 * r['decile']}%": r["cumulativeRevenueCapture"] for r in diagnostics["gainsLift"]
            if r["cumulativeRevenueCapture"] is not None
        }))
        lines.extend(bars("Prediction interval coverage", {
            "Nominal": .8, "Observed": diagnostics["intervalCoverage80"],
        }))
    lines.extend(["", "See report.json for per-column profiling, warnings and experiment provenance."])
    (folder / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def process(source, *, store_id=None, output=DEFAULT_OUTPUT, mapping=None,
            mode="auto", dry_run=False, validate_only=False, compare=False):
    source, output = Path(source), Path(output)
    if output.resolve().is_relative_to(ROOT) and not output.resolve().is_relative_to(ROOT / "ml/data/processed"):
        raise ValueError("Keep private results outside the repository or under ml/data/processed")
    options = mapping or {}
    digest = file_hash(source)
    # An unnamed source can never append to another file.
    store = store_id.strip() if store_id else ""
    if mode not in ("auto", "independent", "reconcile"):
        raise ValueError("Expected auto, independent or reconcile mode")
    if mode == "reconcile" and not store:
        raise ValueError("Reconciliation requires an explicit store ID")
    config = json.dumps([VERSION, POLICY_VERSION, options, mode, validate_only], sort_keys=True)
    registry = output / "registry.sqlite3"
    if not dry_run:
        output.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(":memory:" if dry_run else registry)) as db:
        if dry_run and registry.exists():
            with closing(sqlite3.connect(registry)) as saved:
                saved.backup(db)
        db.execute("""CREATE TABLE IF NOT EXISTS runs (
            id TEXT PRIMARY KEY, store TEXT, config TEXT, file_hash TEXT, normalized TEXT,
            history INTEGER, trained INTEGER, report TEXT)""")
        db.execute("BEGIN IMMEDIATE")
        args = (store, config)

        def lookup(column, value):
            row = db.execute(
                f"SELECT report FROM runs WHERE store=? AND config=? AND {column}=?",
                (*args, value),
            ).fetchone()
            if row:
                return dict(json.loads(row[0]), replay=column, new_rows=0, new_invoices=0,
                            replay_filename=source.name, replay_file_hash=digest)

        existing = lookup("file_hash", digest)
        if existing:
            return existing
        raw, info = read_source(source, options)
        normalized = fingerprint(raw)
        existing = lookup("normalized", normalized)
        if existing:
            return existing
        if file_hash(source) != digest:
            raise ValueError("Source changed while being read")
        clean, report = prepare(raw, options)
        run_id = uuid.uuid4().hex
        report.update(info, dataset_id=run_id, source=source.name, store_id=store or None,
                      file_hash=digest, normalized_hash=normalized, policy=POLICY_VERSION,
                      cleaning_version=VERSION, processed_at=datetime.now(timezone.utc).isoformat(),
                      previous_rows=0, new_rows=0, new_invoices=0, features=FEATURE_COLUMNS,
                      mode=mode, dry_run=dry_run, validate_only=validate_only, trained=False)
        previous = None
        prior = None
        if store and mode != "independent":
            row = db.execute("SELECT report FROM runs WHERE store=? AND history=1 ORDER BY rowid DESC LIMIT 1",
                             (store,)).fetchone()
            if not row and mode == "reconcile":
                raise ValueError("Reconciliation requires existing store history")
            if row:
                prior = json.loads(row[0])
                report["parent"] = prior["dataset_id"]
                report["previous_rows"] = prior["history_rows"]
                if not clean.empty:
                    if prior["currency"] != report["currency"]:
                        report["blockers"].append("Currency differs from store history")
                        clean = clean.iloc[:0]
                    else:
                        previous = load_history(output / prior["dataset_id"])
                        if fingerprint(previous) != prior["history_hash"]:
                            raise ValueError("Registered history does not match its fingerprint")
        history = reconcile(clean, previous, report)
        classification = assess(history, report)
        report.update(classification=classification, decision="Excluded from training. Existing model retained.")
        if classification != "E":
            report["new_rows"] = len(clean) - report["overlap_lines"]
            if previous is None:
                report["new_invoices"] = int(history.invoice.nunique())
            report["history_hash"] = fingerprint(history)
        if dry_run:
            return report
        register = not validate_only and report["new_rows"] > 0
        with tempfile.TemporaryDirectory(dir=output) as staging:
            folder = Path(staging) / run_id
            folder.mkdir()
            if register:
                history.to_csv(folder / "history.csv.gz", index=False, date_format="%Y-%m-%d")
                if classification in ("A", "B"):
                    from experiment import train_candidate
                    train_candidate(history, report, folder, prior, compare)
                else:
                    report["decision"] = "History saved for future intake. No candidate trained."
            elif validate_only:
                report["decision"] = "Validation only. No history or model changed."
            write_report(folder, report)
            db.execute("INSERT INTO runs VALUES (?,?,?,?,?,?,?,?)",
                       (run_id, *args, digest, normalized, int(register and mode != "independent"),
                        int(report["trained"]), json.dumps(report, allow_nan=False, default=str)))
            folder.rename(output / run_id)
        db.commit()
        return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--mapping", type=Path)
    parser.add_argument("--store-id")
    parser.add_argument("--mode", choices=("auto", "independent", "reconcile"), default="auto")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--validate-only", action="store_true")
    parser.add_argument("--compare", action="store_true")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = vars(parser.parse_args())
    source = args.pop("input")
    if args["mapping"]:
        args["mapping"] = json.loads(args["mapping"].read_text(encoding="utf-8-sig"))
    try:
        report = process(source, **args)
    except (ValueError, OSError, ImportError) as error:
        parser.error(str(error))
    print(json.dumps({k: report.get(k) for k in (
        "dataset_id", "classification", "raw_rows", "clean_rows", "new_rows", "blockers",
        "decision", "replay", "trained")}, indent=2))
    if not args["dry_run"]:
        print(args["output"] / report["dataset_id"] / "report.md")


if __name__ == "__main__":
    main()
