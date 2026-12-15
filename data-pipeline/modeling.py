"""Step 3 (M2-05 / M2-06): train, evaluate honestly, and export for M3.

Usage (from the repository root, after clean.py):
    python data-pipeline/modeling.py
    python data-pipeline/modeling.py --generated-on 2026-12-05     # fixed date for reruns

Time-ordered evaluation (no random row splits):
    1. Fit on TRAIN cutoffs      -> evaluate on VALIDATION cutoff   (model development)
    2. Fit on TRAIN + VALIDATION -> evaluate on TEST cutoff          (final reported numbers)
    3. Fit on all labelled cutoffs -> predict the NEXT 90 days (unobserved) for the dashboard
"""
import argparse
import json
import sys
from datetime import date

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor

import config
import features
from handoff import write_m3_handoff

TARGET = "target_net_revenue_90d"


# ---------------------------------------------------------------- baselines
def baseline_prev90(df):
    """Naive baseline 1: 'the next 90 days will look like the last 90 days'."""
    return df["rev_last_90d"]


def baseline_rate(df):
    """Naive baseline 2: lifetime average spend per day x 90 (tenure floored at 90 days)."""
    return df["net_revenue"] / df["tenure_days"].clip(lower=config.HORIZON_DAYS) * config.HORIZON_DAYS


def baseline_zero(df):
    """Naive baseline 3: predict no signed net revenue in the forecast window."""
    # Preserve the input index so predictions remain aligned with evaluation rows.
    return pd.Series(0.0, index=df.index, dtype="float64")


# ---------------------------------------------------------------- model
def fit_model(train):
    model = RandomForestRegressor(
        n_estimators=200, min_samples_leaf=5, random_state=config.RANDOM_STATE, n_jobs=-1,
    )
    model.fit(train[config.FEATURE_COLUMNS], train[TARGET])
    return model


# ---------------------------------------------------------------- metrics
def metrics(actual, predicted):
    err = predicted - actual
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


def rolling_origin_backtest(lines):
    """Evaluate on successive, non-overlapping future windows.

    A labelled cutoff is eligible for training only when its complete target
    window ends on or before the evaluation cutoff. This prevents the model
    from learning outcomes that would not yet have been known at prediction
    time. Rolling results are exported separately from the fixed importer
    contract (train/validation/test).
    """
    if len(config.ROLLING_TEST_CUTOFFS) < 3:
        raise ValueError("At least three rolling test cutoffs are required for multi-window evaluation.")

    candidate_cutoffs = sorted(set(config.TRAIN_CUTOFFS + [config.VALIDATION_CUTOFF]))
    previous_target_end = None
    prediction_rows, evaluation_rows = [], []

    for cutoff in config.ROLLING_TEST_CUTOFFS:
        cutoff = pd.Timestamp(cutoff)
        if previous_target_end is not None and previous_target_end > cutoff:
            raise ValueError("Rolling test target windows overlap; revise ROLLING_TEST_CUTOFFS.")
        features.check_target_is_observed(lines, cutoff)

        # [cutoff, cutoff + horizon) is the target interval; only earlier
        # labels fully observed by this cutoff are available for training.
        train_cutoffs = [
            candidate for candidate in candidate_cutoffs
            if candidate < cutoff and candidate + pd.Timedelta(days=config.HORIZON_DAYS) <= cutoff
        ]
        if len(train_cutoffs) < 2:
            raise ValueError(
                f"Rolling cutoff {cutoff.date()} has fewer than two fully observed training cutoffs."
            )

        train = features.build_labelled(lines, train_cutoffs)
        holdout = features.build_labelled(lines, [cutoff])
        model = fit_model(train)
        model_prediction = pd.Series(model.predict(holdout[config.FEATURE_COLUMNS]), index=holdout.index)
        predictions = {
            config.MODEL_NAME: model_prediction,
            "baseline_prev90": baseline_prev90(holdout),
            "baseline_rate": baseline_rate(holdout),
            "baseline_zero": baseline_zero(holdout),
        }

        stage = f"rolling_test_{cutoff.date().isoformat()}"
        rows, _ = evaluate(stage, holdout, predictions)
        evaluation_rows.extend(rows)

        row_data = {
            "cutoff_date": holdout["cutoff_date"],
            "customer_id": holdout["customer_id"],
            "actual_net_revenue_90d": holdout[TARGET],
            "model_version": config.MODEL_VERSION,
            "training_cutoff_count": len(train_cutoffs),
            "training_cutoffs": ",".join(c.date().isoformat() for c in train_cutoffs),
        }
        row_data.update(predictions)
        prediction_rows.append(pd.DataFrame(row_data))
        previous_target_end = cutoff + pd.Timedelta(days=config.HORIZON_DAYS)

    evaluation = pd.DataFrame(evaluation_rows)
    summary_rows = []
    for name, group in evaluation.groupby("model", sort=False):
        summary_rows.append({
            "model": name,
            "window_count": int(group["cutoff_date"].nunique()),
            **{
                f"{metric}_{stat}": float(group[metric].mean() if stat == "mean" else group[metric].std(ddof=0))
                for metric in ("mae", "rmse", "bias")
                for stat in ("mean", "std")
            },
        })
    predictions = pd.concat(prediction_rows, ignore_index=True)
    summary = pd.DataFrame(summary_rows)
    return predictions, evaluation, summary


def tidy(df):
    """Dates -> YYYY-MM-DD text, numbers -> 2 decimals, sorted by customer (stable, diff-friendly)."""
    df = df.copy()
    for col in df.columns:
        if pd.api.types.is_datetime64_any_dtype(df[col]):
            df[col] = df[col].dt.strftime("%Y-%m-%d")
        elif pd.api.types.is_float_dtype(df[col]):
            df[col] = df[col].round(2)
    return df.sort_values("customer_id").reset_index(drop=True)


def run(generated_on):
    lines = features.load_clean_lines()
    last_date = lines["invoice_date"].max()

    train = features.build_labelled(lines, config.TRAIN_CUTOFFS)
    val = features.build_labelled(lines, [config.VALIDATION_CUTOFF])
    test = features.build_labelled(lines, [config.TEST_CUTOFF])
    rolling_predictions, rolling_evaluation, rolling_summary = rolling_origin_backtest(lines)

    overall, segments = [], []

    # 1) validation: fit on train only
    m1 = fit_model(train)
    preds = {config.MODEL_NAME: pd.Series(m1.predict(val[config.FEATURE_COLUMNS]), index=val.index),
             "baseline_prev90": baseline_prev90(val), "baseline_rate": baseline_rate(val),
             "baseline_zero": baseline_zero(val)}
    o, s = evaluate("validation", val, preds)
    overall += o; segments += s

    # 2) test: fit on train + validation (the test cutoff is never seen in training)
    trainval = pd.concat([train, val], ignore_index=True)
    m2 = fit_model(trainval)
    test_pred = pd.Series(m2.predict(test[config.FEATURE_COLUMNS]), index=test.index)
    preds = {config.MODEL_NAME: test_pred, "baseline_prev90": baseline_prev90(test),
             "baseline_rate": baseline_rate(test), "baseline_zero": baseline_zero(test)}
    o, s = evaluate("test", test, preds)
    overall += o; segments += s

    # 3) production: fit on every labelled cutoff, predict the future snapshot
    final_cutoff = last_date.normalize() + pd.Timedelta(days=1)
    alltrain = pd.concat([trainval, test], ignore_index=True)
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

    rolling_predictions.round(2).to_csv(out / "rolling_origin_predictions.csv", index=False)
    rolling_evaluation.round(4).to_csv(out / "rolling_origin_evaluation.csv", index=False)
    rolling_summary.round(4).to_csv(out / "rolling_origin_summary.csv", index=False)

    pd.DataFrame({"feature": config.FEATURE_COLUMNS, "importance": m3.feature_importances_}) \
        .sort_values("importance", ascending=False).round(4).to_csv(out / "feature_importance.csv", index=False)

    meta = {
        "model_version": config.MODEL_VERSION, "model_name": config.MODEL_NAME,
        "data_version": "uci-online-retail-ii-502",
        "policy_version": config.POLICY_VERSION,
        "policy_status": "proposed",
        "horizon_days": config.HORIZON_DAYS, "currency": config.CURRENCY,
        "target": "signed net revenue (sales minus cancellations) in the 90 days after the cutoff",
        "train_cutoffs": [c.date().isoformat() for c in config.TRAIN_CUTOFFS],
        "validation_cutoff": config.VALIDATION_CUTOFF.date().isoformat(),
        "test_cutoff": config.TEST_CUTOFF.date().isoformat(),
        "prediction_cutoff": final_cutoff.date().isoformat(),
        "data_ends": last_date.isoformat(),
        "sample_counts": {"train": len(train), "validation": len(val), "test": len(test), "prediction": len(snap)},
        "generated_on": generated_on,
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
        "limitations": [
            "Revenue proxy for the next 90 days, not lifetime profit (no cost data).",
            "Customers who first buy after the cutoff are not predicted (cold start).",
            "Only one 90-day test window; it covers Sep-Dec 2011, a seasonal peak for this retailer.",
            "Targets can be negative (returns) and are not clipped.",
        ],
    }
    (out / "model_run.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    write_m3_handoff(cm, pr, ev, meta, out)
    write_evaluation_report(ev, meta, rolling_evaluation, rolling_summary)

    print(ev[["stage", "model", "n_customers", "zero_spend_share", "mae", "rmse", "bias"]].to_string(index=False))
    print(f"\nExports written to {out}")
    return ev


def write_evaluation_report(evaluation, metadata, rolling_evaluation, rolling_summary):
    """Write a concise, sourced, human-readable report from measured run results."""
    test_rows = evaluation[evaluation["stage"] == "test"]
    best_mae = test_rows.loc[test_rows["mae"].idxmin()]
    best_rmse = test_rows.loc[test_rows["rmse"].idxmin()]
    rows = [
        "# M2 model evaluation report",
        "",
        "**Status:** Measured on the supplied UCI workbook using the proposed M2 cleaning policy; team approval is pending.",
        "",
        "Source: Chen, D. (2012), *Online Retail II*, UCI Machine Learning Repository, DOI https://doi.org/10.24432/C5CG6D, CC BY 4.0. Currency: GBP.",
        "",
        f"- Model: `{metadata['model_name']}` (`{metadata['model_version']}`)",
        f"- Policy: `{metadata['policy_version']}`",
        f"- Generated: {metadata['generated_on']}",
        f"- Validation cutoff: {metadata['validation_cutoff']}",
        f"- Final test cutoff: {metadata['test_cutoff']}",
        f"- Dashboard prediction cutoff: {metadata['prediction_cutoff']}",
        f"- Prediction horizon: {metadata['horizon_days']} days",
        "",
        "## Measured results",
        "",
        "MAE and RMSE are GBP; bias is prediction minus actual in GBP. Zero-spend share is the fraction of targets equal to zero in that split.",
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
        "Each test window is evaluated using only training labels whose full 90-day target window ended by that test cutoff. The three target windows do not overlap. Standard deviation summarizes metric variation across those windows; it is not a customer-level prediction interval.",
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
        "### Mean and spread across windows",
        "",
        "| Model | Windows | Mean MAE ± SD | Mean RMSE ± SD | Mean bias ± SD |",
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
        "## Interpretation and limits",
        "",
        f"On the final test window, the lowest MAE was from `{best_mae['model']}` ({float(best_mae['mae']):.2f} GBP) and the lowest RMSE was from `{best_rmse['model']}` ({float(best_rmse['rmse']):.2f} GBP). Metric rankings can differ; use the measured values rather than an accuracy percentage.",
        "",
        "The final test is one historical window from September to December 2011 and may reflect seasonal behavior. The forecasts estimate signed revenue, not profit or causal campaign impact. Customers first purchasing after a cutoff are not forecast at that cutoff.",
        "",
        "The cleaning and identity rules remain proposed. M3 must also accept signed historical and prediction values before the JSON handoff can be imported; see `output_contract.md`.",
        "",
    ])
    config.DOCS_DATA_DIR.mkdir(parents=True, exist_ok=True)
    (config.DOCS_DATA_DIR / "model_evaluation_report.md").write_text("\n".join(rows), encoding="utf-8")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Train, evaluate and export CLV predictions.")
    parser.add_argument("--generated-on", default=date.today().isoformat(), help="date stamp for outputs (YYYY-MM-DD)")
    args = parser.parse_args(argv)
    run(args.generated_on)


if __name__ == "__main__":
    sys.exit(main())
