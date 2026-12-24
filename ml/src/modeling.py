"""Step 3 (M2-05 / M2-06): train, evaluate honestly, and export for M3.

Usage (from the repository root, after clean.py):
    python ml/src/modeling.py
    python ml/src/modeling.py --generated-on 2026-12-05     # fixed date for reruns

Time-ordered evaluation (no random row splits):
    1. Fit on TRAIN cutoffs      -> evaluate on VALIDATION cutoff   (model development)
    2. Fit on TRAIN + VALIDATION -> evaluate on TEST cutoff          (final reported numbers)
    3. Fit on all labelled cutoffs -> predict the NEXT 90 days (unobserved) for the dashboard
"""
import argparse
import gzip
import hashlib
import json
import os
import subprocess
import sys
from datetime import date

import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import GradientBoostingRegressor, RandomForestClassifier

import config
import features
from clv_core.models import (
    baseline_prev90 as _core_baseline_prev90,
    baseline_rate as _core_baseline_rate,
    baseline_zero,
    fit_random_forest,
)
from handoff import write_m3_handoff

TARGET = "target_net_revenue_90d"
PURCHASE_TARGET = "target_has_purchase_90d"
GRADIENT_BOOSTING_NAME = "GradientBoostingRegressor"
TWO_STEP_NAME = "TwoStepBuySpend"


# ---------------------------------------------------------------- baselines
def baseline_prev90(df):
    """Naive baseline 1: 'the next 90 days will look like the last 90 days'."""
    return _core_baseline_prev90(df)


def baseline_rate(df):
    """Naive baseline 2: lifetime average spend per day x horizon."""
    return _core_baseline_rate(df, config.HORIZON_DAYS)


# ---------------------------------------------------------------- model
def fit_model(train):
    return fit_random_forest(
        train,
        n_estimators=200,
        min_samples_leaf=5,
        random_state=config.RANDOM_STATE,
    )


def fit_model_candidates(train):
    """Fit the agreed candidates; Random Forest remains the production default."""
    gradient_boosting = GradientBoostingRegressor(
        n_estimators=120, max_depth=2, min_samples_leaf=5,
        loss="huber", random_state=config.RANDOM_STATE,
    )
    gradient_boosting.fit(train[config.FEATURE_COLUMNS], train[TARGET])

    purchase_labels = train[PURCHASE_TARGET].astype(int)
    if purchase_labels.nunique() < 2:
        purchase_model = DummyClassifier(strategy="constant", constant=int(purchase_labels.iloc[0]))
    else:
        default_jobs = min(4, os.cpu_count() or 2)
        n_jobs = max(1, int(os.environ.get("ML_N_JOBS", str(default_jobs))))
        purchase_model = RandomForestClassifier(
            n_estimators=150, min_samples_leaf=5, class_weight="balanced_subsample",
            random_state=config.RANDOM_STATE, n_jobs=n_jobs,
        )
    purchase_model.fit(train[config.FEATURE_COLUMNS], purchase_labels)

    buyer_rows = train.loc[train[PURCHASE_TARGET].astype(bool)]
    spend_model = None
    if not buyer_rows.empty:
        spend_model = GradientBoostingRegressor(
            n_estimators=120, max_depth=2, min_samples_leaf=5,
            loss="huber", random_state=config.RANDOM_STATE,
        )
        spend_model.fit(buyer_rows[config.FEATURE_COLUMNS], buyer_rows[TARGET])

    return {
        config.MODEL_NAME: fit_model(train),
        GRADIENT_BOOSTING_NAME: gradient_boosting,
        TWO_STEP_NAME: (purchase_model, spend_model),
    }


def predict_model_candidates(models, df):
    predictions = {
        config.MODEL_NAME: pd.Series(models[config.MODEL_NAME].predict(df[config.FEATURE_COLUMNS]), index=df.index),
        GRADIENT_BOOSTING_NAME: pd.Series(models[GRADIENT_BOOSTING_NAME].predict(df[config.FEATURE_COLUMNS]), index=df.index),
    }
    purchase_model, spend_model = models[TWO_STEP_NAME]
    if spend_model is None:
        two_step = np.zeros(len(df), dtype=float)
    else:
        classes = list(purchase_model.classes_)
        if 1 not in classes:
            probability = np.zeros(len(df), dtype=float)
        else:
            probability = purchase_model.predict_proba(df[config.FEATURE_COLUMNS])[:, classes.index(1)]
        conditional_signed_spend = spend_model.predict(df[config.FEATURE_COLUMNS])
        two_step = probability * conditional_signed_spend
    predictions[TWO_STEP_NAME] = pd.Series(two_step, index=df.index)
    return predictions


# ---------------------------------------------------------------- metrics
def metrics(actual, predicted):
    actual_values = np.asarray(actual, dtype=float).reshape(-1)
    predicted_values = np.asarray(predicted, dtype=float).reshape(-1)
    if len(actual_values) == 0 or len(actual_values) != len(predicted_values):
        raise ValueError("Actual and predicted values must be non-empty and have equal lengths.")
    if not np.isfinite(actual_values).all() or not np.isfinite(predicted_values).all():
        raise ValueError("Actual and predicted values must be finite.")
    err = predicted_values - actual_values
    return {
        "mae": float(np.abs(err).mean()),
        "rmse": float(np.sqrt((err ** 2).mean())),
        "bias": float(err.mean()),          # >0 means we over-predict on average
    }


def evaluate(stage, df, predictions):
    """`predictions` is {model_name: Series aligned with df}. Returns (overall rows, segment rows)."""
    overall, segments = [], []
    cutoff = df["cutoff_date"].iloc[0].date().isoformat()
    recency_bucket = pd.cut(df["recency_days"], [-1, 30, 90, 180, 10_000], labels=["0-30d", "31-90d", "91-180d", ">180d"])
    freq_bucket = pd.cut(df["frequency"], [0, 1, 4, 10_000], labels=["1 order", "2-4 orders", "5+ orders"])
    for name, pred in predictions.items():
        row = {"stage": stage, "cutoff_date": cutoff, "model": name, "n_customers": len(df),
               "zero_spend_share": float((df[TARGET] == 0).mean())}
        row.update(metrics(df[TARGET], pred))
        overall.append(row)
        for seg_name, bucket in (("recency", recency_bucket), ("frequency", freq_bucket)):
            for label in bucket.cat.categories:
                m = (bucket == label).to_numpy()
                if m.sum() == 0:
                    continue
                seg = {"stage": stage, "model": name, "segment_type": seg_name, "segment": label, "n_customers": int(m.sum())}
                seg.update(metrics(df.loc[m, TARGET], pred[m]))
                segments.append(seg)
    return overall, segments


def with_baselines(df, model_predictions):
    return {
        **model_predictions,
        "baseline_prev90": baseline_prev90(df),
        "baseline_rate": baseline_rate(df),
        "baseline_zero": baseline_zero(df),
    }


def rolling_origin_backtest(lines):
    """Evaluate at least three chronological 90-day windows without label leakage."""
    if len(config.ROLLING_TEST_CUTOFFS) < 3:
        raise ValueError("At least three rolling test cutoffs are required.")
    candidate_cutoffs = sorted(set(config.TRAIN_CUTOFFS + [config.VALIDATION_CUTOFF]))
    previous_window_end = None
    prediction_frames, evaluation_rows, gains_rows = [], [], []
    for cutoff in config.ROLLING_TEST_CUTOFFS:
        cutoff = pd.Timestamp(cutoff)
        if previous_window_end is not None and previous_window_end > cutoff:
            raise ValueError("Rolling 90-day test windows overlap; revise ROLLING_TEST_CUTOFFS.")
        features.check_target_is_observed(lines, cutoff)
        train_cutoffs = [
            candidate for candidate in candidate_cutoffs
            if candidate < cutoff and candidate + pd.Timedelta(days=config.HORIZON_DAYS) <= cutoff
        ]
        if len(train_cutoffs) < 2:
            raise ValueError(f"Rolling cutoff {cutoff.date()} has fewer than two fully observed training cutoffs.")

        train = features.build_labelled(lines, train_cutoffs)
        holdout = features.build_labelled(lines, [cutoff])
        model_predictions = predict_model_candidates(fit_model_candidates(train), holdout)
        predictions = with_baselines(holdout, model_predictions)
        stage = f"rolling_test_{cutoff.date().isoformat()}"
        rows, _ = evaluate(stage, holdout, predictions)
        evaluation_rows.extend(rows)
        gains_rows.extend(decile_gains(stage, holdout, predictions))

        row_frame = pd.DataFrame({
            "customer_id": holdout["customer_id"],
            "cutoff_date": holdout["cutoff_date"],
            "actual_net_revenue_90d": holdout[TARGET],
            "training_cutoff_count": len(train_cutoffs),
            "training_cutoffs": ",".join(c.date().isoformat() for c in train_cutoffs),
            "model_version": config.MODEL_VERSION,
        })
        for name, values in predictions.items():
            row_frame[name] = values
        prediction_frames.append(row_frame)
        previous_window_end = cutoff + pd.Timedelta(days=config.HORIZON_DAYS)

    evaluation = pd.DataFrame(evaluation_rows)
    summary_rows = []
    for model_name, rows in evaluation.groupby("model", sort=False):
        summary_rows.append({
            "model": model_name,
            "window_count": int(rows["cutoff_date"].nunique()),
            **{
                f"{metric}_{stat}": float(rows[metric].mean() if stat == "mean" else rows[metric].std(ddof=0))
                for metric in ("mae", "rmse", "bias")
                for stat in ("mean", "std")
            },
        })
    return (
        pd.concat(prediction_frames, ignore_index=True),
        evaluation,
        pd.DataFrame(summary_rows),
        pd.DataFrame(gains_rows),
    )


def _cleaning_sensitivity_scenarios(lines):
    line_fields = [
        "invoice", "stock_code", "description", "quantity", "invoice_date",
        "unit_price", "customer_id", "country",
    ]
    within_sheet_duplicates = lines.duplicated(subset=line_fields + ["source_sheet"], keep="first")
    negative_quantity = lines["quantity"] < 0
    return [
        ("exclude_negative_quantity", lines.loc[~negative_quantity].copy(), negative_quantity),
        ("exclude_within_sheet_duplicates", lines.loc[~within_sheet_duplicates].copy(), within_sheet_duplicates),
    ]


def cleaning_sensitivity(lines, primary_test_evaluation):
    """One-factor-at-a-time check for negative quantities and same-sheet duplicates."""
    rows = []
    primary = primary_test_evaluation[primary_test_evaluation["stage"] == "test"]
    for record in primary.to_dict(orient="records"):
        rows.append({
            **record, "scenario": "approved_proposed_policy", "rows_removed": 0,
            "signed_revenue_removed": 0.0, "mae_delta_vs_primary": 0.0,
            "rmse_delta_vs_primary": 0.0,
        })

    train_cutoffs = config.TRAIN_CUTOFFS + [config.VALIDATION_CUTOFF]
    for scenario, scenario_lines, removed_mask in _cleaning_sensitivity_scenarios(lines):
        train = features.build_labelled(lines=scenario_lines, cutoffs=train_cutoffs)
        holdout = features.build_labelled(lines=scenario_lines, cutoffs=[config.TEST_CUTOFF])
        predictions = with_baselines(holdout, predict_model_candidates(fit_model_candidates(train), holdout))
        scenario_metrics, _ = evaluate("sensitivity", holdout, predictions)
        primary_by_model = primary.set_index("model")
        for row in scenario_metrics:
            original = primary_by_model.loc[row["model"]]
            rows.append({
                **row,
                "scenario": scenario,
                "rows_removed": int(removed_mask.sum()),
                "signed_revenue_removed": float(lines.loc[removed_mask, "line_revenue"].sum()),
                "mae_delta_vs_primary": float(row["mae"] - original["mae"]),
                "rmse_delta_vs_primary": float(row["rmse"] - original["rmse"]),
            })
    return pd.DataFrame(rows)


def _file_sha256(path):
    digest = hashlib.sha256()
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rb") as source:
        while True:
            block = source.read(1024 * 1024)
            if not block:
                break
            digest.update(block)
    return digest.hexdigest()


def _git_provenance():
    def git_output(*args):
        try:
            result = subprocess.run(
                ["git", *args], cwd=config.REPO_ROOT, check=True,
                capture_output=True, text=True, timeout=5,
            )
            return result.stdout.strip()
        except (OSError, subprocess.SubprocessError):
            return None

    commit = git_output("rev-parse", "HEAD")
    status = git_output("status", "--porcelain", "--untracked-files=no")
    return {"code_commit": commit, "code_worktree_dirty": bool(status) if status is not None else None}


def decile_gains(stage, df, predictions):
    """Return cumulative decile revenue capture and lift by prediction rank."""
    n = len(df)
    if n == 0:
        return []
    actual = df[TARGET].to_numpy(dtype=float)
    total_signed_revenue = float(actual.sum())
    cutoff = pd.Timestamp(df["cutoff_date"].iloc[0]).date().isoformat()
    rows = []
    for model_name, predicted in predictions.items():
        pred_arr = np.asarray(predicted, dtype=float)
        is_constant = bool(np.ptp(pred_arr) == 0.0)
        order = np.argsort(-pred_arr, kind="mergesort")
        rank = np.empty(n, dtype=int)
        rank[order] = np.arange(n)
        decile = np.minimum(10, rank * 10 // n + 1)
        grouped = []
        for label in range(1, 11):
            mask = decile == label
            if not mask.any():
                continue
            grouped.append({"decile": label, "n_customers": int(mask.sum()), "actual": float(actual[mask].sum())})
        cumulative_revenue = 0.0
        cumulative_customers = 0
        for group in grouped:
            cumulative_revenue += group["actual"]
            cumulative_customers += group["n_customers"]
            population_share = cumulative_customers / n
            if total_signed_revenue <= 0:
                revenue_share = None
                lift = None
            elif is_constant:
                revenue_share = population_share
                lift = 1.0
            else:
                revenue_share = cumulative_revenue / total_signed_revenue
                lift = revenue_share / population_share if population_share else None
            rows.append({
                "stage": stage, "cutoff_date": cutoff, "model": model_name,
                "decile": group["decile"], "n_customers": group["n_customers"],
                "cumulative_customers": cumulative_customers,
                "cumulative_population_share": population_share,
                "decile_actual_net_revenue": group["actual"],
                "total_actual_net_revenue": total_signed_revenue,
                "cumulative_revenue_capture_share": revenue_share,
                "lift_vs_random": lift,
                "capture_interpretable": total_signed_revenue > 0,
            })
    return rows


def tidy(df):
    """Dates -> YYYY-MM-DD text, numbers -> 2 decimals, sorted by customer (stable, diff-friendly)."""
    df = df.copy()
    for col in df.columns:
        if pd.api.types.is_datetime64_any_dtype(df[col]):
            df[col] = df[col].dt.strftime("%Y-%m-%d")
        elif pd.api.types.is_float_dtype(df[col]):
            df[col] = df[col].round(2)
    return df.sort_values("customer_id").reset_index(drop=True)


def run(generated_on, *, provenance=None):
    if provenance is None:
        provenance = _git_provenance()
    lines = features.load_clean_lines()
    last_date = lines["invoice_date"].max()

    train = features.build_labelled(lines, config.TRAIN_CUTOFFS)
    val = features.build_labelled(lines, [config.VALIDATION_CUTOFF])
    test = features.build_labelled(lines, [config.TEST_CUTOFF])
    rolling_predictions, rolling_evaluation, rolling_summary, rolling_gains = rolling_origin_backtest(lines)

    overall, segments = [], []
    gains_rows = []

    # 1) validation: fit on train only
    models_validation = fit_model_candidates(train)
    preds = with_baselines(val, predict_model_candidates(models_validation, val))
    o, s = evaluate("validation", val, preds)
    overall += o; segments += s
    gains_rows += decile_gains("validation", val, preds)

    # 2) test: fit on train + validation (the test cutoff is never seen in training)
    trainval = pd.concat([train, val], ignore_index=True)
    models_test = fit_model_candidates(trainval)
    test_model_predictions = predict_model_candidates(models_test, test)
    test_pred = test_model_predictions[config.MODEL_NAME]
    preds = with_baselines(test, test_model_predictions)
    o, s = evaluate("test", test, preds)
    overall += o; segments += s
    gains_rows += decile_gains("test", test, preds)
    gains_rows.extend(rolling_gains.to_dict(orient="records"))

    # 3) production: fit on every labelled cutoff, predict the future snapshot
    final_cutoff = last_date.normalize() + pd.Timedelta(days=1)
    alltrain = pd.concat([trainval, test], ignore_index=True)
    # Continue publishing Random Forest until the team reviews the candidates
    # and a documented rule supports changing the production default.
    m3 = fit_model(alltrain)
    snap = features.build_snapshot(lines, final_cutoff, with_target=False)
    snap_pred = m3.predict(snap[config.FEATURE_COLUMNS])

    # ------------------------------------------------ exports
    out = config.EXPORT_DIR
    out.mkdir(parents=True, exist_ok=True)

    metrics_cols = ["customer_id", "cutoff_date", "first_purchase_date", "last_purchase_date", "recency_days",
                    "tenure_days", "frequency", "sales_revenue", "return_revenue", "net_revenue",
                    "avg_order_value", "rev_last_90d", "rev_last_180d"]
    cm = snap[metrics_cols].copy()
    cm["currency"] = config.CURRENCY
    tidy(cm).to_csv(out / "customer_metrics.csv", index=False)

    pr = pd.DataFrame({
        "customer_id": snap["customer_id"], "cutoff_date": snap["cutoff_date"],
        "horizon_days": config.HORIZON_DAYS,
        "predicted_net_revenue_90d": snap_pred,
        "baseline_net_revenue_90d": baseline_prev90(snap),
        "currency": config.CURRENCY, "model_version": config.MODEL_VERSION,
        "policy_version": config.POLICY_VERSION,
        "generated_on": generated_on,
    })
    tidy(pr).to_csv(out / "predictions.csv", index=False)

    bt = pd.DataFrame({
        "customer_id": test["customer_id"], "cutoff_date": test["cutoff_date"],
        "actual_net_revenue_90d": test[TARGET], "predicted_net_revenue_90d": test_pred,
        "baseline_prev90": baseline_prev90(test), "baseline_rate": baseline_rate(test),
        "baseline_zero": baseline_zero(test),
        "model_version": config.MODEL_VERSION,
    })
    tidy(bt).to_csv(out / "backtest_predictions.csv", index=False)

    ev = pd.DataFrame(overall).round(4)
    ev["model_version"] = config.MODEL_VERSION
    ev.to_csv(out / "model_evaluation.csv", index=False)
    pd.DataFrame(segments).round(4).to_csv(out / "model_evaluation_segments.csv", index=False)
    pd.DataFrame(gains_rows).round(6).to_csv(out / "decile_gains.csv", index=False)

    sensitivity = cleaning_sensitivity(lines, ev)
    sensitivity.round(4).to_csv(out / "cleaning_sensitivity.csv", index=False)

    precision = {col: 2 for col in rolling_predictions.select_dtypes(include="number")}
    rolling_predictions.round(precision).to_csv(out / "rolling_origin_predictions.csv", index=False)
    rolling_evaluation.round(4).to_csv(out / "rolling_origin_evaluation.csv", index=False)
    rolling_summary.round(4).to_csv(out / "rolling_origin_summary.csv", index=False)

    pd.DataFrame({"feature": config.FEATURE_COLUMNS, "importance": m3.feature_importances_}) \
        .sort_values("importance", ascending=False).round(4).to_csv(out / "feature_importance.csv", index=False)

    data_hash = _file_sha256(config.CLEAN_LINES_CSV)
    run_identity = "|".join((
        config.MODEL_VERSION, config.POLICY_VERSION, final_cutoff.date().isoformat(),
        data_hash, provenance.get("code_commit") or "unknown", str(config.RANDOM_STATE),
    ))
    run_id = f"{config.MODEL_VERSION}_{hashlib.sha256(run_identity.encode('utf-8')).hexdigest()[:20]}"
    meta = {
        "run_id": run_id,
        "model_version": config.MODEL_VERSION, "model_name": config.MODEL_NAME,
        "candidate_models": [config.MODEL_NAME, GRADIENT_BOOSTING_NAME, TWO_STEP_NAME],
        "production_model": config.MODEL_NAME,
        "data_version": "uci-online-retail-ii-502",
        "policy_version": config.POLICY_VERSION,
        "policy_status": config.POLICY_STATUS,
        "output_status": "approved",
        "horizon_days": config.HORIZON_DAYS, "currency": config.CURRENCY,
        "target": "signed net revenue (sales minus cancellations) in the 90 days after the cutoff",
        "train_cutoffs": [c.date().isoformat() for c in config.TRAIN_CUTOFFS],
        "validation_cutoff": config.VALIDATION_CUTOFF.date().isoformat(),
        "test_cutoff": config.TEST_CUTOFF.date().isoformat(),
        "prediction_cutoff": final_cutoff.date().isoformat(),
        "data_ends": last_date.isoformat(),
        "sample_counts": {"train": len(train), "validation": len(val), "test": len(test), "prediction": len(snap)},
        "generated_on": generated_on,
        "seed": config.RANDOM_STATE,
        "data_hash": data_hash,
        **provenance,
        "evaluation_summary": {
            f"{row['stage']}_{row['model']}": {
                "mae": float(row["mae"]), "rmse": float(row["rmse"]),
                "bias": float(row["bias"]), "zero_spend_share": float(row["zero_spend_share"]),
                "n_customers": int(row["n_customers"]),
            }
            for row in overall
        },
        "evaluation_baselines": ["baseline_prev90", "baseline_rate", "baseline_zero"],
        "rolling_origin_test_cutoffs": [c.date().isoformat() for c in config.ROLLING_TEST_CUTOFFS],
        "rolling_origin_summary": rolling_summary.to_dict(orient="records"),
        "limitations": [
            "Revenue proxy for the next 90 days, not lifetime profit (no cost data).",
            "Customers who first buy after the cutoff are not predicted (cold start).",
            "Historical results use one retailer and do not establish generalization to other businesses.",
            "Targets can be negative (returns) and are not clipped.",
            "Two-step buy/spend forecasts model purchase likelihood and conditional signed revenue; they are exploratory candidates, not the production default.",
        ],
    }
    (out / "model_run.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    write_m3_handoff(cm, pr, ev, meta, out)
    write_evaluation_report(ev, meta, rolling_evaluation, rolling_summary, gains_rows, sensitivity)

    print(ev[["stage", "model", "n_customers", "zero_spend_share", "mae", "rmse", "bias"]].to_string(index=False))
    print(f"\nExports written to {out}")
    return ev


def write_evaluation_report(evaluation, metadata, rolling_evaluation, rolling_summary, gains, sensitivity):
    """Write measured model, rolling-window, gains/lift and policy sensitivity results."""
    test_rows = evaluation[evaluation["stage"] == "test"]
    best_mae = test_rows.loc[test_rows["mae"].idxmin()]
    best_rmse = test_rows.loc[test_rows["rmse"].idxmin()]
    rows = [
        "# Model evaluation report",
        "",
        "**Status:** Measured on the supplied UCI workbook under the approved M1 cleaning policy; see `docs/data/model_card.md` for scope and limitations.",
        "",
        "Source: Chen, D. (2012), *Online Retail II*, UCI Machine Learning Repository, DOI https://doi.org/10.24432/C5CG6D, CC BY 4.0. Currency: GBP.",
        "",
        f"- Model: `{metadata['model_name']}` (`{metadata['model_version']}`)",
        f"- Candidate models: {', '.join(metadata['candidate_models'])}",
        f"- Production forecast model: `{metadata['production_model']}`",
        f"- Policy: `{metadata['policy_version']}`",
        f"- Run ID: `{metadata['run_id']}`",
        f"- Code commit: `{metadata['code_commit'] or 'unavailable'}` (working tree dirty: `{metadata['code_worktree_dirty']}`)",
        f"- Clean data SHA-256: `{metadata['data_hash']}`",
        f"- Random seed: `{metadata['seed']}`",
        f"- Generated: {metadata['generated_on']}",
        f"- Validation cutoff: {metadata['validation_cutoff']}",
        f"- Final test cutoff: {metadata['test_cutoff']}",
        f"- Dashboard prediction cutoff: {metadata['prediction_cutoff']}",
        f"- Prediction horizon: {metadata['horizon_days']} days",
        "",
        "## Measured results",
        "",
        "MAE and RMSE are GBP; bias is prediction minus actual in GBP. Zero-spend share is the fraction of targets equal to zero in that split. Revenue forecasts are signed revenue proxies, not profit or lifetime value.",
        "The zero baseline predicts exactly GBP 0 for every customer; it is included as a simple reference, not as a trained model.",
        "",
        "| Split | Model | Customers | Zero-spend share | MAE (GBP) | RMSE (GBP) | Bias (GBP) |",
        "|---|---|---:|---:|---:|---:|---:|",
    ]
    for row in evaluation.to_dict(orient="records"):
        rows.append(
            f"| {row['stage']} | {row['model']} | {int(row['n_customers'])} | "
            f"{float(row['zero_spend_share']):.4f} | {float(row['mae']):.2f} | "
            f"{float(row['rmse']):.2f} | {float(row['bias']):.2f} |"
        )
    rows.extend([
        "",
        "## Rolling-origin results",
        "",
        "These three 90-day target windows do not overlap. For each window, training uses only labels whose target window had ended by that cutoff. The table reports per-window results; the summary reports mean ± population standard deviation across windows.",
        "",
        "| Cutoff | Model | Customers | MAE (GBP) | RMSE (GBP) | Bias (GBP) |",
        "|---|---|---:|---:|---:|---:|",
    ])
    for row in rolling_evaluation.to_dict(orient="records"):
        rows.append(
            f"| {row['cutoff_date']} | {row['model']} | {int(row['n_customers'])} | "
            f"{float(row['mae']):.2f} | {float(row['rmse']):.2f} | {float(row['bias']):.2f} |"
        )
    rows.extend([
        "",
        "### Rolling-window mean and spread",
        "",
        "| Model | Windows | MAE mean ± SD | RMSE mean ± SD | Bias mean ± SD |",
        "|---|---:|---:|---:|---:|",
    ])
    for row in rolling_summary.to_dict(orient="records"):
        rows.append(
            f"| {row['model']} | {int(row['window_count'])} | "
            f"{float(row['mae_mean']):.2f} ± {float(row['mae_std']):.2f} | "
            f"{float(row['rmse_mean']):.2f} ± {float(row['rmse_std']):.2f} | "
            f"{float(row['bias_mean']):.2f} ± {float(row['bias_std']):.2f} |"
        )
    rows.extend([
        "",
        "## Gains and lift",
        "",
        "Customers are ranked from highest to lowest forecast. At each decile, cumulative revenue capture is the share of total signed 90-day revenue in the highest-ranked customers to that point. Lift divides capture by the cumulative customer share. These ratios are omitted when total signed revenue is not positive, because the ratio is not meaningful for a non-positive denominator.",
        "",
        "| Split/window | Model | Top 20% revenue capture | Top 20% lift vs random |",
        "|---|---|---:|---:|",
    ])
    top_twenty = [row for row in gains if int(row["decile"]) == 2]
    for row in top_twenty:
        capture = "N/A" if row["cumulative_revenue_capture_share"] is None else f"{row['cumulative_revenue_capture_share']:.1%}"
        lift = "N/A" if row["lift_vs_random"] is None else f"{row['lift_vs_random']:.2f}x"
        rows.append(f"| {row['stage']} | {row['model']} | {capture} | {lift} |")
    rows.extend([
        "",
        "The full decile table is in `ml/data/exports/decile_gains.csv`.",
        "",
        "## Cleaning sensitivity",
        "",
        "Each alternate is a one-factor-at-a-time rerun on the fixed final cutoff. Cohort size can change as a rule changes eligibility; compare both metrics and sample counts. The approved policy keeps negative-quantity lines where unit price is positive and retains within-sheet duplicates.",
        "",
        "| Scenario | Model | Customers | MAE (GBP) | Δ MAE vs primary | RMSE (GBP) | Δ RMSE vs primary |",
        "|---|---|---:|---:|---:|---:|---:|",
    ])
    for row in sensitivity.to_dict(orient="records"):
        rows.append(
            f"| {row['scenario']} | {row['model']} | {int(row['n_customers'])} | "
            f"{float(row['mae']):.2f} | {float(row['mae_delta_vs_primary']):+.2f} | "
            f"{float(row['rmse']):.2f} | {float(row['rmse_delta_vs_primary']):+.2f} |"
        )
    rows.extend([
        "",
        "## Interpretation and limits",
        "",
        f"On the fixed final test window, the lowest MAE was from `{best_mae['model']}` ({float(best_mae['mae']):.2f} GBP) and the lowest RMSE was from `{best_rmse['model']}` ({float(best_rmse['rmse']):.2f} GBP). Metric rankings can differ. Reproducible, leakage-free evaluation and honest baseline comparison are the success criteria; no model is expected to beat every baseline on every split.",
        "",
        "The model candidates are evaluated for review; Random Forest remains the production forecast until results and a selection rule are approved. The two-step model estimates purchase probability multiplied by signed revenue conditional on a purchase. Segments and churn labels, where present in the application, are rule-based rather than trained AI predictions.",
        "",
        "The forecasts are for one historical retailer and do not prove marketing impact. Customers first purchasing after a cutoff are outside that cutoff's prediction cohort. The approved cleaning policy applies to this benchmark.",
        "",
    ])
    config.DOCS_DATA_DIR.mkdir(parents=True, exist_ok=True)
    (config.DOCS_DATA_DIR / "model_evaluation_report.md").write_text("\n".join(rows), encoding="utf-8")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Train, evaluate and export 90-day signed net-revenue forecasts.")
    parser.add_argument("--generated-on", default=date.today().isoformat(), help="date stamp for outputs (YYYY-MM-DD)")
    args = parser.parse_args(argv)
    run(args.generated_on)


if __name__ == "__main__":
    sys.exit(main())
