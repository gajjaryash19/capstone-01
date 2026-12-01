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

TARGET = "target_net_revenue_90d"


# ---------------------------------------------------------------- baselines
def baseline_prev90(df):
    """Naive baseline 1: 'the next 90 days will look like the last 90 days'."""
    return df["rev_last_90d"]


def baseline_rate(df):
    """Naive baseline 2: lifetime average spend per day x 90 (tenure floored at 90 days)."""
    return df["net_revenue"] / df["tenure_days"].clip(lower=config.HORIZON_DAYS) * config.HORIZON_DAYS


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

    overall, segments = [], []

    # 1) validation: fit on train only
    m1 = fit_model(train)
    preds = {config.MODEL_NAME: pd.Series(m1.predict(val[config.FEATURE_COLUMNS]), index=val.index),
             "baseline_prev90": baseline_prev90(val), "baseline_rate": baseline_rate(val)}
    o, s = evaluate("validation", val, preds)
    overall += o; segments += s

    # 2) test: fit on train + validation (the test cutoff is never seen in training)
    trainval = pd.concat([train, val], ignore_index=True)
    m2 = fit_model(trainval)
    test_pred = pd.Series(m2.predict(test[config.FEATURE_COLUMNS]), index=test.index)
    preds = {config.MODEL_NAME: test_pred, "baseline_prev90": baseline_prev90(test), "baseline_rate": baseline_rate(test)}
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
        "generated_on": generated_on,
    })
    tidy(pr).to_csv(out / "predictions.csv", index=False)

    bt = pd.DataFrame({
        "customer_id": test["customer_id"], "cutoff_date": test["cutoff_date"],
        "actual_net_revenue_90d": test[TARGET], "predicted_net_revenue_90d": test_pred,
        "baseline_prev90": baseline_prev90(test), "baseline_rate": baseline_rate(test),
        "model_version": config.MODEL_VERSION,
    })
    tidy(bt).to_csv(out / "backtest_predictions.csv", index=False)

    ev = pd.DataFrame(overall).round(4)
    ev["model_version"] = config.MODEL_VERSION
    ev.to_csv(out / "model_evaluation.csv", index=False)
    pd.DataFrame(segments).round(4).to_csv(out / "model_evaluation_segments.csv", index=False)

    pd.DataFrame({"feature": config.FEATURE_COLUMNS, "importance": m3.feature_importances_}) \
        .sort_values("importance", ascending=False).round(4).to_csv(out / "feature_importance.csv", index=False)

    meta = {
        "model_version": config.MODEL_VERSION, "model_name": config.MODEL_NAME,
        "horizon_days": config.HORIZON_DAYS, "currency": config.CURRENCY,
        "target": "signed net revenue (sales minus cancellations) in the 90 days after the cutoff",
        "train_cutoffs": [c.date().isoformat() for c in config.TRAIN_CUTOFFS],
        "validation_cutoff": config.VALIDATION_CUTOFF.date().isoformat(),
        "test_cutoff": config.TEST_CUTOFF.date().isoformat(),
        "prediction_cutoff": final_cutoff.date().isoformat(),
        "data_ends": last_date.isoformat(),
        "sample_counts": {"train": len(train), "validation": len(val), "test": len(test), "prediction": len(snap)},
        "generated_on": generated_on,
        "limitations": [
            "Revenue proxy for the next 90 days, not lifetime profit (no cost data).",
            "Customers who first buy after the cutoff are not predicted (cold start).",
            "Only one 90-day test window; it covers Sep-Dec 2011, a seasonal peak for this retailer.",
            "Targets can be negative (returns) and are not clipped.",
        ],
    }
    (out / "model_run.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    print(ev[["stage", "model", "n_customers", "zero_spend_share", "mae", "rmse", "bias"]].to_string(index=False))
    print(f"\nExports written to {out}")
    return ev


def main(argv=None):
    parser = argparse.ArgumentParser(description="Train, evaluate and export CLV predictions.")
    parser.add_argument("--generated-on", default=date.today().isoformat(), help="date stamp for outputs (YYYY-MM-DD)")
    args = parser.parse_args(argv)
    run(args.generated_on)


if __name__ == "__main__":
    sys.exit(main())
