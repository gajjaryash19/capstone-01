"""Offline reporting around the same temporal trainer used for Vyora uploads."""
from __future__ import annotations

import time
from importlib.metadata import version

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import r2_score

from clv_core.config import FEATURE_COLUMNS, HORIZON_DAYS, MODEL_NAME, TARGET_COLUMN
from clv_core.models import (
    bootstrap_model_vs_baseline, compute_eval_metrics, compute_spearman_rank,
    train_and_predict_clv,
)
from intake import file_hash, fingerprint
from modeling import fit_model_candidates, predict_model_candidates


def scores(actual, predicted):
    values = compute_eval_metrics(actual, predicted)
    values["R2"] = float(r2_score(actual, predicted)) if actual.nunique() > 1 else None
    values["Spearman"] = compute_spearman_rank(actual, predicted)
    return values


def compare_scores(before, after):
    changes = {}
    for metric in ("MAE", "RMSE", "Bias", "R2", "Spearman"):
        a, b = before[metric], after[metric]
        row = {"previous": a, "candidate": b}
        if a is not None and b is not None:
            row["change"] = b - a
            if metric in ("MAE", "RMSE") and a > 0:
                row["improvement_pct"] = round(100 * (a - b) / a, 4)
        changes[metric] = row
    return changes


def matched_forecast(prior, history, folder, test, prediction, report):
    # Only compare a forecast frozen before the same 90 days. Never deserialize
    # downloaded models, or score the final all-labels refit on its own labels.
    cutoff = test.cutoff_date.iloc[0]
    if not prior or prior.get("prediction_cutoff") != str(cutoff.date()):
        return
    if fingerprint(history.loc[history.invoice_date < cutoff]) != prior["history_hash"]:
        return
    path = folder.parents[1] / prior["dataset_id"] / "forecast.csv"
    if file_hash(path) != prior["forecast_hash"]:
        raise ValueError("Prior forecast fingerprint mismatch")
    saved = pd.read_csv(path, dtype={"customer_id": str}, keep_default_na=False)
    if not saved.customer_id.is_unique or set(saved.customer_id) != set(test.customer_id):
        return
    previous = test.customer_id.map(saved.set_index("customer_id").prediction)
    actual = test[TARGET_COLUMN]
    report["comparison_note"] = "Same store, population and target window as the frozen prior forecast."
    report["comparison"] = compare_scores(scores(actual, previous), report["test"])
    report["paired"] = bootstrap_model_vs_baseline(
        actual, prediction, previous, baseline_name=prior["candidate_version"], n_bootstrap=2000,
    )
    if report["comparison"]["MAE"]["change"] > 0:
        report["decision"] = "Candidate rejected. Holdout MAE increased."
    elif report["paired"]["significant"] and report["comparison"]["RMSE"]["change"] <= 0:
        report["decision"] = "Review only. Confirm gains across fresh windows and customer groups before promotion."


def train_candidate(history, report, folder, prior, compare):
    started = time.perf_counter()
    report["decision"] = "No reliable improvement established. Existing model retained."
    report["comparison_note"] = "No matching frozen forecast for this business and window."

    def on_test(training, test, predicted):
        actual = test[TARGET_COLUMN]
        report["test"] = scores(actual, predicted)
        report["test_cutoff"] = str(test.cutoff_date.iloc[0].date())
        report["fit_cutoffs"] = sorted(training.cutoff_date.dt.strftime("%Y-%m-%d").unique().tolist())
        report["holdout_training_rows"] = len(training)
        report["test_rows"] = len(test)
        masks = {
            "high_historical_spend": test.net_revenue >= test.net_revenue.quantile(.8),
            "one_order": test.frequency == 1,
            "returning": test.frequency >= 2,
            "limited_history": (test.frequency < 2) | (test.tenure_days < 14),
            "refunds": test.return_revenue != 0,
        }
        report["segments"] = {
            name: dict(count=int(mask.sum()), **scores(actual[mask], predicted[mask]))
            for name, mask in masks.items() if mask.any()
        }
        if compare:
            candidates = fit_model_candidates(training)
            report["additional_benchmarks"] = {
                name: scores(actual, forecasts)
                for name, forecasts in predict_model_candidates(candidates, test).items()
                if name != MODEL_NAME
            }
            matched_forecast(prior, history, folder, test, predicted, report)

    snapshot, forecasts, records, meta = train_and_predict_clv(history, holdout_callback=on_test)
    report["training_seconds"] = round(time.perf_counter() - started, 4)
    if meta["evaluation_mode"] != "out_of_time_rf":
        report["classification"] = "D"
        report["blockers"].append("Not enough eligible buyers for distinct training, validation and test cohorts")
        report["decision"] = "No validated candidate. Existing model retained."
        return
    model = meta["fitted_model"]
    report.update(
        trained=True, candidate_version=report["dataset_id"], previous_version=(prior or {}).get("candidate_version"),
        prediction_cutoff=str(meta["cutoff_date"]), training_rows=meta["training_cohort_size"],
        evaluation_mode=meta["evaluation_mode"], model_name=meta["model_name"], seed=meta["seed"],
        cutoff_date=str(meta["cutoff_date"]), horizon_days=HORIZON_DAYS,
        data_hash=report["history_hash"], best_params=meta["best_params"],
        parameters=model.get_params(), diagnostics=meta["diagnostics"], evaluation=records,
        packages={p: version(p) for p in ("numpy", "pandas", "scikit-learn", "scipy", "joblib")},
        snapshot_bytes=int(snapshot.memory_usage(deep=True).sum()),
    )
    report["validation_mae"] = next(r["metric_value"] for r in records if
                                    r["split_name"] == "validation" and r["metric_name"] == meta["model_name"] + ".MAE")
    report["test_minus_validation_mae"] = report["test"]["MAE"] - report["validation_mae"]
    forecast_path = folder / "forecast.csv"
    forecasts.rename_axis("customer_id").rename("prediction").to_csv(forecast_path)
    report["forecast_hash"] = file_hash(forecast_path)
    path = folder / "candidate.joblib"
    joblib.dump({"model_run_id": report["dataset_id"], "model": model,
                 "metadata": dict(report)}, path, compress=3)
    restored = joblib.load(path)["model"]
    started = time.perf_counter()
    replay = restored.predict(snapshot[FEATURE_COLUMNS])
    report["prediction_seconds"] = round(time.perf_counter() - started, 5)
    np.testing.assert_allclose(replay, forecasts.reindex(snapshot.customer_id).to_numpy())
    report.update(artifact=path.name, artifact_hash=file_hash(path))
