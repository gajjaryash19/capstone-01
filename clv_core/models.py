"""Shared baselines, probabilistic benchmarks, evaluation diagnostics, and RandomForest CLV training."""
from __future__ import annotations

import os
from typing import Any, Callable, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.special import gammaln, hyp2f1
from scipy.stats import spearmanr
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import GradientBoostingRegressor, RandomForestClassifier, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.metrics import accuracy_score, brier_score_loss, r2_score, roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from clv_core.config import (
    FEATURE_COLUMNS,
    HORIZON_DAYS,
    MODEL_NAME,
    PURCHASE_TARGET_COLUMN,
    RANDOM_STATE,
    TARGET_COLUMN,
)
from clv_core.features import build_feature_snapshot

LINEAR_BASELINE_NAME = "LinearRidgeBaseline"
BGNBD_BASELINE_NAME = "BGNBD_GammaGamma"
GRADIENT_BOOSTING_NAME = "GradientBoostingRegressor"

_FEATURE_LABELS: Dict[str, str] = {
    "recency_days": "days since last order",
    "tenure_days": "account tenure",
    "frequency": "total purchase frequency",
    "net_revenue": "lifetime net revenue",
    "sales_revenue": "gross sales revenue",
    "return_revenue": "return adjustments",
    "avg_order_value": "average order value",
    "rev_last_90d": "last 90-day spend",
    "rev_last_180d": "last 180-day spend",
    "orders_last_90d": "last 90-day order count",
    "orders_last_180d": "last 180-day order count",
}


def baseline_prev90(df: pd.DataFrame) -> pd.Series:
    """Naive baseline: repeat spend from the previous 90 days."""
    return df["rev_last_90d"]


def baseline_rate(df: pd.DataFrame, horizon_days: int = HORIZON_DAYS) -> pd.Series:
    """Naive baseline: average daily spend multiplied by the horizon."""
    return df["net_revenue"] / df["tenure_days"].clip(lower=horizon_days) * horizon_days


def baseline_zero(df: pd.DataFrame) -> pd.Series:
    """Naive baseline: predict zero net revenue while preserving row index."""
    return pd.Series(0.0, index=df.index, dtype="float64")


def fit_ridge_baseline(
    train_df: pd.DataFrame,
    *,
    alpha: float = 10.0,
) -> Pipeline:
    """Fit a standardized linear Ridge regression baseline on configured CLV features."""
    pipe = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("ridge", Ridge(alpha=alpha, random_state=RANDOM_STATE)),
        ]
    )
    pipe.fit(train_df[FEATURE_COLUMNS], train_df[TARGET_COLUMN])
    return pipe


def _prepare_bgnbd_arrays(df: pd.DataFrame) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Extract classic (x, t_x, T, monetary) arrays in 30-day period units."""
    x = np.maximum(0.0, df["frequency"].to_numpy(dtype=float) - 1.0)
    T = np.maximum(0.25, df["tenure_days"].to_numpy(dtype=float) / 30.0)
    rec = np.maximum(0.0, df["recency_days"].to_numpy(dtype=float) / 30.0)
    t_x = np.clip(T - rec, 0.0, T)
    t_x = np.where(x == 0, 0.0, t_x)
    monetary = np.maximum(0.0, df["avg_order_value"].to_numpy(dtype=float))
    return x, t_x, T, monetary


class BGNBDModel:
    """Lightweight sklearn-compatible BG/NBD + Gamma-Gamma estimator for joblib persistence."""

    def __init__(
        self,
        *,
        r: float,
        alpha: float,
        a: float,
        b: float,
        p: float,
        q: float,
        v: float,
        horizon_days: int = HORIZON_DAYS,
        use_rate_fallback: bool = False,
    ) -> None:
        self.r = float(r)
        self.alpha = float(alpha)
        self.a = float(a)
        self.b = float(b)
        self.p = float(p)
        self.q = float(q)
        self.v = float(v)
        self.horizon_days = int(horizon_days)
        self.use_rate_fallback = bool(use_rate_fallback)
        self.feature_importances_ = np.zeros(len(FEATURE_COLUMNS), dtype=float)

    def fit(self, X: pd.DataFrame, y: pd.Series | np.ndarray | None = None) -> "BGNBDModel":  # noqa: ARG002
        fitted = fit_bgnbd_gamma_gamma(X, self.horizon_days)
        self.__dict__.update(fitted.__dict__)
        return self

    def get_params(self, deep: bool = True) -> Dict[str, Any]:  # noqa: ARG002
        return {
            "r": self.r,
            "alpha": self.alpha,
            "a": self.a,
            "b": self.b,
            "p": self.p,
            "q": self.q,
            "v": self.v,
            "horizon_days": self.horizon_days,
            "use_rate_fallback": self.use_rate_fallback,
        }

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        if len(df) == 0:
            return np.empty(0, dtype=float)
        if self.use_rate_fallback:
            return baseline_rate(df, self.horizon_days).to_numpy(dtype=float)

        ex, et_x, eT, em = _prepare_bgnbd_arrays(df)
        efreq = df["frequency"].to_numpy(dtype=float)
        t_horizon = float(self.horizon_days) / 30.0
        r, alpha, a, b = self.r, self.alpha, self.a, self.b
        p, q, v = self.p, self.q, self.v

        p_alive = np.where(
            ex > 0,
            1.0
            / (
                1.0
                + (a / (b + np.maximum(ex - 1.0, 0.0)))
                * np.power((alpha + eT) / (alpha + et_x), r + ex)
            ),
            1.0,
        )
        hyp_arg = t_horizon / (alpha + eT + t_horizon)
        ratio = np.power((alpha + eT) / (alpha + eT + t_horizon), r + ex)
        hyp_val = hyp2f1(r + ex, b + ex, a + b + ex - 1.0, hyp_arg)
        if abs(a - 1.0) < 1e-3:
            exp_purchases = p_alive * (r + ex) / (alpha + eT) * t_horizon
        else:
            exp_purchases = (
                p_alive * ((a + b + ex - 1.0) / (a - 1.0)) * (1.0 - ratio * hyp_val)
            )
            exp_purchases = np.where(
                np.isfinite(exp_purchases) & (exp_purchases >= 0),
                np.minimum(exp_purchases, 50.0),
                p_alive * (ex + r) / (alpha + eT) * t_horizon,
            )

        pop_mean_m = max(0.0, float(v * p / max(q - 1.0, 0.25)))
        weight = (p * efreq) / (p * efreq + max(q - 1.0, 0.25))
        expected_aov = weight * em + (1.0 - weight) * pop_mean_m
        expected_spend = np.maximum(0.0, exp_purchases) * expected_aov
        return np.where(np.isfinite(expected_spend), expected_spend, 0.0)

    def score(self, X: pd.DataFrame, y: pd.Series | np.ndarray) -> float:
        y_arr = np.asarray(y, dtype=float)
        if len(y_arr) < 2 or np.all(y_arr == y_arr[0]):
            return 0.0
        return float(r2_score(y_arr, self.predict(X)))


def fit_bgnbd_gamma_gamma(
    train_df: pd.DataFrame,
    horizon_days: int = HORIZON_DAYS,
) -> BGNBDModel:
    """Fit MLE BG/NBD + Gamma-Gamma parameters on `train_df` RFM summaries."""
    if len(train_df) < 5:
        return BGNBDModel(r=1.0, alpha=2.0, a=1.0, b=2.0, p=2.0, q=3.0, v=1.0, horizon_days=horizon_days, use_rate_fallback=True)

    x, t_x, T, _ = _prepare_bgnbd_arrays(train_df)
    if np.all(x == 0):
        return BGNBDModel(r=1.0, alpha=2.0, a=1.0, b=2.0, p=2.0, q=3.0, v=1.0, horizon_days=horizon_days, use_rate_fallback=True)

    def _bgnbd_nll(params: np.ndarray) -> float:
        r, alpha, a, b = params
        if min(r, alpha, a, b) <= 1e-4:
            return 1e12
        ln_a1 = gammaln(r + x) - gammaln(r) + r * np.log(alpha)
        ln_a2 = gammaln(a + b) + gammaln(b + x) - gammaln(b) - gammaln(a + b + x)
        ln_a3 = -(r + x) * np.log(alpha + T)
        ln_a4 = np.where(
            x > 0,
            np.log(a) - np.log(b + np.maximum(x - 1.0, 0.0)) - (r + x) * np.log(alpha + t_x),
            0.0,
        )
        max_term = np.maximum(ln_a3, np.where(x > 0, ln_a4, -1e9))
        log_sum = max_term + np.log1p(
            np.where(x > 0, np.exp(np.minimum(ln_a3, ln_a4) - max_term), 0.0)
        )
        ll = ln_a1 + ln_a2 + log_sum
        if not np.all(np.isfinite(ll)):
            return 1e12
        return float(-np.sum(ll))

    res = minimize(
        _bgnbd_nll,
        x0=np.array([1.0, 2.0, 1.0, 2.0]),
        bounds=[(1e-3, 50.0), (1e-3, 100.0), (1e-3, 50.0), (1e-3, 50.0)],
        method="L-BFGS-B",
        options={"maxiter": 80},
    )
    r, alpha, a, b = res.x if res.success else (1.0, 2.0, 1.0, 2.0)

    rep_mask = x > 0
    if int(rep_mask.sum()) >= 5:
        freq_rep = train_df["frequency"].to_numpy(dtype=float)[rep_mask]
        m_rep = np.maximum(1e-2, train_df["avg_order_value"].to_numpy(dtype=float)[rep_mask])

        def _gg_nll(gg_params: np.ndarray) -> float:
            p, q, v = gg_params
            if min(p, q, v) <= 1e-3:
                return 1e12
            ll = (
                gammaln(p * freq_rep + q)
                - gammaln(p * freq_rep)
                - gammaln(q)
                + q * np.log(v)
                + (p * freq_rep - 1.0) * np.log(m_rep)
                + (p * freq_rep) * np.log(freq_rep)
                - (p * freq_rep + q) * np.log(freq_rep * m_rep + v)
            )
            return float(-np.sum(ll)) if np.all(np.isfinite(ll)) else 1e12

        gg_res = minimize(
            _gg_nll,
            x0=np.array([2.0, 3.0, max(1.0, float(np.median(m_rep)))]),
            bounds=[(1e-2, 50.0), (1.01, 50.0), (1e-2, 1e6)],
            method="L-BFGS-B",
            options={"maxiter": 60},
        )
        p, q, v = gg_res.x if gg_res.success else (2.0, 3.0, max(1.0, float(np.median(m_rep))))
    else:
        p, q, v = 2.0, 3.0, max(1.0, float(np.median(np.maximum(1.0, train_df["avg_order_value"]))))

    return BGNBDModel(r=r, alpha=alpha, a=a, b=b, p=p, q=q, v=v, horizon_days=horizon_days)


def fit_predict_bgnbd_gamma_gamma(
    train_df: pd.DataFrame,
    eval_df: pd.DataFrame,
    horizon_days: int = HORIZON_DAYS,
) -> pd.Series:
    """
    Classic BG/NBD + Gamma-Gamma CLV benchmark (Fader, Hardie & Lee 2005).
    Fits MLE parameters on `train_df` RFM summaries and predicts expected spend on `eval_df`.
    """
    if len(eval_df) == 0:
        return pd.Series(dtype="float64")
    model = fit_bgnbd_gamma_gamma(train_df, horizon_days)
    return pd.Series(model.predict(eval_df), index=eval_df.index, dtype="float64")


def fit_gradient_boosting(
    train_df: pd.DataFrame,
    *,
    n_estimators: int = 120,
    max_depth: int = 2,
    min_samples_leaf: int = 5,
    random_state: int = RANDOM_STATE,
) -> GradientBoostingRegressor:
    """Fit a deterministic Huber-loss GradientBoostingRegressor on configured CLV features."""
    model = GradientBoostingRegressor(
        loss="huber",
        n_estimators=n_estimators,
        max_depth=max_depth,
        min_samples_leaf=min_samples_leaf,
        random_state=random_state,
    )
    model.fit(train_df[FEATURE_COLUMNS], train_df[TARGET_COLUMN])
    return model


def compute_conformal_half_width(
    actual: pd.Series | np.ndarray,
    predicted: pd.Series | np.ndarray,
    *,
    alpha: float = 0.20,
) -> float:
    """Finite-sample split-conformal symmetric half-width for nominal (1 - alpha) coverage."""
    if not (0.0 < alpha < 1.0):
        raise ValueError("alpha must lie strictly between 0 and 1.")
    a = np.asarray(actual, dtype=float).reshape(-1)
    p = np.asarray(predicted, dtype=float).reshape(-1)
    if len(a) == 0 or len(a) != len(p):
        raise ValueError("Actual and predicted values must be non-empty and have equal lengths.")
    if not np.isfinite(a).all() or not np.isfinite(p).all():
        raise ValueError("Actual and predicted values must be finite.")
    abs_res = np.abs(a - p)
    n = len(abs_res)
    level = min(1.0, float(np.ceil((n + 1) * (1.0 - alpha)) / n))
    return float(np.quantile(abs_res, level))


def predict_with_conformal_intervals(
    model: Any,
    df: pd.DataFrame,
    *,
    half_width: float,
) -> Tuple[pd.Series, pd.Series, pd.Series]:
    """Predict point estimate plus symmetric split-conformal interval for any fitted estimator."""
    if not np.isfinite(half_width) or half_width < 0:
        raise ValueError("half_width must be finite and non-negative.")
    point = np.asarray(model.predict(df[FEATURE_COLUMNS]), dtype=float)
    low = point - half_width
    high = point + half_width
    return (
        pd.Series(point, index=df.index),
        pd.Series(low, index=df.index),
        pd.Series(high, index=df.index),
    )


def compute_eval_metrics(actual: pd.Series, predicted: pd.Series) -> Dict[str, float]:
    """Compute MAE, RMSE, Bias, and zero-spend share."""
    actual = np.asarray(actual, dtype=float).reshape(-1)
    predicted = np.asarray(predicted, dtype=float).reshape(-1)
    if not len(actual) or len(actual) != len(predicted):
        raise ValueError("Actual and predicted values must be non-empty and have equal lengths.")
    if not np.isfinite(actual).all() or not np.isfinite(predicted).all():
        raise ValueError("Actual and predicted values must be finite.")
    err = predicted - actual
    return {
        "MAE": float(np.abs(err).mean()),
        "RMSE": float(np.sqrt((err**2).mean())),
        "Bias": float(err.mean()),
        "zero_spend_share": float((actual == 0).mean()),
    }


def compute_spearman_rank(actual: pd.Series, predicted: pd.Series) -> Optional[float]:
    """Compute Spearman rank correlation between actual and predicted spend."""
    if len(actual) < 3 or actual.nunique() < 2 or predicted.nunique() < 2:
        return None
    rho, _ = spearmanr(actual, predicted)
    return round(float(rho), 4) if np.isfinite(rho) else None


def compute_gains_and_lift(
    actual: pd.Series,
    predicted: pd.Series,
    *,
    stage: str,
    model_name: str,
) -> List[Dict[str, Any]]:
    """Compute 10-decile cumulative revenue capture and lift vs random ordering."""
    if len(actual) < 10:
        return []
    actual_arr = actual.to_numpy(dtype=float)
    pred_arr = predicted.to_numpy(dtype=float)
    is_constant = bool(np.ptp(pred_arr) == 0.0)
    frame = pd.DataFrame({"actual": actual_arr, "pred": pred_arr}).sort_values(
        "pred", ascending=False, kind="mergesort"
    )
    frame = frame.reset_index(drop=True)
    n = len(frame)
    total_actual = float(frame["actual"].sum())
    rows: List[Dict[str, Any]] = []
    for decile in range(1, 11):
        cutoff_idx = max(1, min(n, int(np.ceil(decile * n / 10.0))))
        cum_cust_share = cutoff_idx / n
        if total_actual <= 0:
            capture = None
            lift = None
        elif is_constant:
            capture = round(cum_cust_share, 4)
            lift = 1.0
        else:
            cum_rev = float(frame["actual"].iloc[:cutoff_idx].sum())
            share = cum_rev / total_actual
            capture = round(share, 4)
            lift = round(share / cum_cust_share, 3)
        rows.append(
            {
                "stage": stage,
                "model": model_name,
                "decile": decile,
                "customerShare": round(cum_cust_share, 4),
                "cumulativeRevenueCapture": capture,
                "liftVsRandom": lift,
                "customersIncluded": cutoff_idx,
            }
        )
    return rows


def bootstrap_model_vs_baseline(
    actual: pd.Series,
    model_pred: pd.Series,
    baseline_pred: pd.Series,
    *,
    baseline_name: str,
    n_bootstrap: int = 200,
    seed: int = RANDOM_STATE,
) -> Optional[Dict[str, Any]]:
    """Paired customer bootstrap test checking whether model MAE reduction is statistically robust."""
    n = len(actual)
    if n != len(model_pred) or n != len(baseline_pred) or n_bootstrap <= 0:
        raise ValueError("Bootstrap requires paired samples and a positive resample count.")
    if not all(np.isfinite(series.to_numpy(dtype=float)).all()
               for series in (actual, model_pred, baseline_pred)):
        raise ValueError("Bootstrap samples must be finite.")
    if n < 10:
        return None
    rng = np.random.default_rng(seed)
    delta = np.abs(baseline_pred.to_numpy(dtype=float) - actual.to_numpy(dtype=float)) - np.abs(
        model_pred.to_numpy(dtype=float) - actual.to_numpy(dtype=float)
    )
    diffs = np.empty(n_bootstrap, dtype=float)
    chunk_size = max(1, min(n_bootstrap, 250_000 // max(n, 1)))
    for start in range(0, n_bootstrap, chunk_size):
        stop = min(n_bootstrap, start + chunk_size)
        sample_idx = rng.integers(0, n, size=(stop - start, n))
        diffs[start:stop] = delta[sample_idx].mean(axis=1)

    ci_low, ci_high = np.percentile(diffs, [2.5, 97.5])
    mean_gain = float(diffs.mean())
    p_model_better = float(np.mean(diffs > 0.0))
    return {
        "baselineName": baseline_name,
        "metric": "MAE",
        "meanImprovement": round(mean_gain, 2),
        "ciLow": round(float(ci_low), 2),
        "ciHigh": round(float(ci_high), 2),
        "pModelBetter": round(p_model_better, 4),
        "significant": bool(ci_low > 0.0),
        "nResamples": n_bootstrap,
    }


def evaluate_purchase_classifier_vs_rules(
    train_df: pd.DataFrame,
    test_df: pd.DataFrame,
) -> Optional[Dict[str, Any]]:
    """Compare a trained 90-day purchase classifier against rule-based RFM active probability."""
    if len(train_df) < 15 or len(test_df) < 10 or PURCHASE_TARGET_COLUMN not in test_df.columns:
        return None
    y_train = train_df[PURCHASE_TARGET_COLUMN].astype(int).to_numpy()
    y_test = test_df[PURCHASE_TARGET_COLUMN].astype(int).to_numpy()
    if len(np.unique(y_test)) < 2:
        return None

    if len(np.unique(y_train)) < 2:
        clf: Any = DummyClassifier(strategy="constant", constant=int(y_train[0]))
    else:
        clf = RandomForestClassifier(
            n_estimators=100,
            min_samples_leaf=3,
            class_weight="balanced_subsample",
            random_state=RANDOM_STATE,
            n_jobs=1,
        )
    clf.fit(train_df[FEATURE_COLUMNS], y_train)
    classes = list(clf.classes_)
    if 1 in classes:
        clf_prob = clf.predict_proba(test_df[FEATURE_COLUMNS])[:, classes.index(1)]
    else:
        clf_prob = np.zeros(len(test_df), dtype=float)

    recency = test_df["recency_days"].to_numpy(dtype=float)
    rule_prob = np.where(
        recency <= 30, 0.85, np.where(recency <= 90, 0.65, np.where(recency <= 150, 0.45, 0.18))
    )

    return {
        "sampleCount": int(len(test_df)),
        "positiveRate": round(float(y_test.mean()), 4),
        "classifierModel": type(clf).__name__,
        "classifierRocAuc": round(float(roc_auc_score(y_test, clf_prob)), 4),
        "classifierBrier": round(float(brier_score_loss(y_test, clf_prob)), 4),
        "classifierAccuracy": round(float(accuracy_score(y_test, clf_prob >= 0.5)), 4),
        "ruleBasedRocAuc": round(float(roc_auc_score(y_test, rule_prob)), 4),
        "ruleBasedBrier": round(float(brier_score_loss(y_test, rule_prob)), 4),
        "ruleBasedAccuracy": round(float(accuracy_score(y_test, rule_prob >= 0.5)), 4),
    }


def fit_random_forest(
    train_df: pd.DataFrame,
    *,
    n_estimators: int = 200,
    min_samples_leaf: int = 5,
    max_depth: Optional[int] = None,
    random_state: int = RANDOM_STATE,
) -> RandomForestRegressor:
    """Fit a deterministic RandomForestRegressor on configured CLV features."""
    default_jobs = min(4, os.cpu_count() or 2)
    raw_jobs = os.environ.get("ML_N_JOBS")
    try:
        parsed_jobs = int(raw_jobs) if raw_jobs is not None and raw_jobs.strip() else default_jobs
    except ValueError:
        parsed_jobs = default_jobs
    n_jobs = max(1, parsed_jobs)
    model = RandomForestRegressor(
        n_estimators=n_estimators,
        min_samples_leaf=min_samples_leaf,
        max_depth=max_depth,
        random_state=random_state,
        n_jobs=n_jobs,
    )
    model.fit(train_df[FEATURE_COLUMNS], train_df[TARGET_COLUMN])
    return model


def _tune_random_forest_with_model(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
) -> Tuple[Dict[str, Any], List[Dict[str, Any]], RandomForestRegressor]:
    """Perform leakage-free temporal hyperparameter selection and return the best fitted estimator."""
    candidates = [
        {"n_estimators": 100, "min_samples_leaf": 3, "max_depth": 8},
        {"n_estimators": 120, "min_samples_leaf": 3, "max_depth": None},
        {"n_estimators": 150, "min_samples_leaf": 5, "max_depth": 10},
        {"n_estimators": 180, "min_samples_leaf": 8, "max_depth": None},
    ]
    trials: List[Dict[str, Any]] = []
    best_params = candidates[1]
    best_model: Optional[RandomForestRegressor] = None
    best_mae = float("inf")

    for idx, params in enumerate(candidates, start=1):
        model = fit_random_forest(
            train_df,
            n_estimators=params["n_estimators"],
            min_samples_leaf=params["min_samples_leaf"],
            max_depth=params["max_depth"],
        )
        preds = pd.Series(model.predict(val_df[FEATURE_COLUMNS]), index=val_df.index)
        m = compute_eval_metrics(val_df[TARGET_COLUMN], preds)
        trials.append(
            {
                "trial": idx,
                "params": params,
                "valMae": round(m["MAE"], 2),
                "valRmse": round(m["RMSE"], 2),
            }
        )
        if m["MAE"] < best_mae:
            best_mae = m["MAE"]
            best_params = params
            best_model = model

    if best_model is None:
        best_model = fit_random_forest(train_df, **best_params)
    return best_params, trials, best_model


def tune_random_forest_temporal(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
    """Perform leakage-free temporal hyperparameter selection strictly on train -> validation."""
    best_params, trials, _ = _tune_random_forest_with_model(train_df, val_df)
    return best_params, trials


def predict_with_intervals(
    model: RandomForestRegressor,
    df: pd.DataFrame,
    *,
    residual_scale: float = 0.0,
) -> Tuple[pd.Series, pd.Series, pd.Series]:
    """Predict point estimate plus calibrated 10th-90th percentile spend intervals from RF trees."""
    if not np.isfinite(residual_scale) or residual_scale < 0:
        raise ValueError("residual_scale must be finite and non-negative.")
    x = df[FEATURE_COLUMNS].to_numpy(dtype=float)
    tree_preds = np.vstack([tree.predict(x) for tree in model.estimators_])
    point = np.mean(tree_preds, axis=0)
    q_low = np.percentile(tree_preds, 10, axis=0) - residual_scale
    q_high = np.percentile(tree_preds, 90, axis=0) + residual_scale
    low = np.minimum(q_low, point)
    high = np.maximum(q_high, point)
    return (
        pd.Series(point, index=df.index),
        pd.Series(low, index=df.index),
        pd.Series(high, index=df.index),
    )


def compute_permutation_drivers(
    model: RandomForestRegressor,
    eval_df: Optional[pd.DataFrame],
    snap: pd.DataFrame,
) -> Tuple[List[Dict[str, Any]], Dict[str, List[Dict[str, Any]]]]:
    """Compute global permutation importance and per-customer top feature drivers."""
    global_imp: List[Dict[str, Any]] = []
    if eval_df is not None and len(eval_df) >= 10:
        perm = permutation_importance(
            model,
            eval_df[FEATURE_COLUMNS],
            eval_df[TARGET_COLUMN],
            n_repeats=5,
            random_state=RANDOM_STATE,
            n_jobs=1,
        )
        importances = perm.importances_mean
    else:
        importances = model.feature_importances_

    imp_pairs = sorted(
        zip(FEATURE_COLUMNS, importances),
        key=lambda item: abs(float(item[1])),
        reverse=True,
    )
    for feat_name, score in imp_pairs:
        global_imp.append(
            {
                "feature": feat_name,
                "label": _FEATURE_LABELS.get(feat_name, feat_name),
                "importance": round(float(score), 4),
            }
        )

    weights = {
        feat_name: max(0.0, float(score))
        for feat_name, score in zip(FEATURE_COLUMNS, importances)
    }
    if sum(weights.values()) <= 0:
        weights = {feat_name: float(w) for feat_name, w in zip(FEATURE_COLUMNS, model.feature_importances_)}

    medians_arr = np.array([float(snap[feat].median()) for feat in FEATURE_COLUMNS], dtype=float)
    stds_arr = np.array(
        [max(1e-6, float(snap[feat].std(ddof=0))) for feat in FEATURE_COLUMNS], dtype=float
    )
    weights_arr = np.array([weights.get(feat, 0.05) for feat in FEATURE_COLUMNS], dtype=float)
    labels = [_FEATURE_LABELS.get(feat, feat) for feat in FEATURE_COLUMNS]
    medians_rounded = [round(float(m), 2) for m in medians_arr]
    recency_idx = FEATURE_COLUMNS.index("recency_days") if "recency_days" in FEATURE_COLUMNS else -1

    values = snap[FEATURE_COLUMNS].to_numpy(dtype=float)
    z_matrix = (values - medians_arr) / stds_arr
    impacts = np.abs(z_matrix) * weights_arr
    valid_impacts = np.where(np.isfinite(impacts) & (impacts > 0), impacts, -np.inf)

    n_feats = len(FEATURE_COLUMNS)
    top_k = min(3, n_feats)
    cids = snap["customer_id"].astype(str).tolist()
    drivers_by_customer: Dict[str, List[Dict[str, Any]]] = {}
    for row_idx, cid in enumerate(cids):
        row_imp = valid_impacts[row_idx]
        if top_k < n_feats:
            top_indices = np.argpartition(row_imp, -top_k)[-top_k:]
            top_indices = top_indices[np.argsort(row_imp[top_indices])[::-1]]
        else:
            top_indices = np.argsort(row_imp)[::-1]
        row_drivers: List[Dict[str, Any]] = []
        for f_idx in top_indices:
            if row_imp[f_idx] == -np.inf:
                continue
            z = float(z_matrix[row_idx, f_idx])
            if f_idx == recency_idx:
                direction = "down" if z > 0.25 else ("up" if z < -0.25 else "neutral")
            else:
                direction = "up" if z > 0.25 else ("down" if z < -0.25 else "neutral")
            row_drivers.append(
                {
                    "feature": FEATURE_COLUMNS[f_idx],
                    "label": labels[f_idx],
                    "value": round(float(values[row_idx, f_idx]), 2),
                    "cohortMedian": medians_rounded[f_idx],
                    "direction": direction,
                }
            )
        drivers_by_customer[cid] = row_drivers

    return global_imp, drivers_by_customer


def _evaluate_online_split(
    split_name: str,
    df: pd.DataFrame,
    model: Any,
    horizon_days: int,
    *,
    train_df_for_baselines: Optional[pd.DataFrame] = None,
    candidate_predictions: Optional[Dict[str, pd.Series]] = None,
    selected_model_name: str = MODEL_NAME,
) -> List[Dict[str, Any]]:
    predictions: Dict[str, pd.Series] = {}
    if candidate_predictions is not None:
        predictions.update(candidate_predictions)
    else:
        predictions[MODEL_NAME] = pd.Series(model.predict(df[FEATURE_COLUMNS]), index=df.index)
    predictions.update(
        {
            "baseline_prev90": baseline_prev90(df),
            "baseline_rate": baseline_rate(df, horizon_days),
            "baseline_zero": baseline_zero(df),
        }
    )
    if train_df_for_baselines is not None and len(train_df_for_baselines) >= 10:
        ridge = fit_ridge_baseline(train_df_for_baselines)
        predictions[LINEAR_BASELINE_NAME] = pd.Series(
            ridge.predict(df[FEATURE_COLUMNS]), index=df.index
        )
        if BGNBD_BASELINE_NAME not in predictions:
            predictions[BGNBD_BASELINE_NAME] = fit_predict_bgnbd_gamma_gamma(
                train_df_for_baselines, df, horizon_days
            )

    records: List[Dict[str, Any]] = []
    sample_count = int(len(df))
    for name, pred in predictions.items():
        for metric_key, metric_val in compute_eval_metrics(df[TARGET_COLUMN], pred).items():
            records.append(
                {
                    "split_name": split_name,
                    "metric_name": f"{name}.{metric_key}",
                    "metric_value": metric_val,
                    "sample_count": sample_count,
                    "is_baseline": name != selected_model_name,
                }
            )
    return records


def _rolling_backtest(clean: pd.DataFrame, validation_start: pd.Timestamp, horizon_days: int) -> list[dict]:
    """Expand training by fully observed cohorts, reserving validation and test for later."""
    step = pd.Timedelta(days=horizon_days)
    earliest = clean["invoice_date"].min() + pd.Timedelta(days=30)
    history = []
    windows = []
    for offset in range(4, 0, -1):
        origin = validation_start - offset * step
        if origin < earliest:
            continue
        cohort = build_feature_snapshot(clean, origin, horizon_days, with_target=True)
        if cohort.empty:
            continue
        if history and len(cohort) >= 15:
            train = pd.concat(history, ignore_index=True)
            if len(train) >= 20:
                # Fixed parameters avoid using the later validation winner in earlier folds.
                model = fit_random_forest(train)
                actual = cohort[TARGET_COLUMN]
                scores = compute_eval_metrics(actual, model.predict(cohort[FEATURE_COLUMNS]))
                baseline = compute_eval_metrics(actual, baseline_prev90(cohort))
                windows.append({
                    "window": f"Rolling ({origin.date()})",
                    "trainingCutoff": str(origin.date()),
                    "evaluationStart": str(origin.date()),
                    "evaluationEndExclusive": str((origin + step).date()),
                    "sampleCount": len(cohort),
                    "mae": round(scores["MAE"], 2),
                    "rmse": round(scores["RMSE"], 2),
                    "bias": round(scores["Bias"], 2),
                    "previous90Mae": round(baseline["MAE"], 2),
                })
        history.append(cohort)
    return windows


def train_and_predict_clv(
    clean: pd.DataFrame,
    horizon_days: int = HORIZON_DAYS,
    *,
    stage_callback: Optional[Callable[[str], None]] = None,
    holdout_callback: Optional[Callable[[pd.DataFrame, pd.DataFrame, pd.Series], None]] = None,
) -> Tuple[pd.DataFrame, pd.Series, List[Dict[str, Any]], Dict[str, Any]]:
    """
    Train an out-of-time RandomForest CLV model with temporal tuning, classic/linear benchmarks,
    calibrated prediction intervals, Gains/Lift, bootstrap significance, and permutation drivers.
    """
    def _notify(stage: str) -> None:
        if stage_callback is not None:
            stage_callback(stage)

    _notify("features")
    min_date = clean["invoice_date"].min().normalize()
    max_date = clean["invoice_date"].max().normalize()
    span_days = int((max_date - min_date).days)
    final_cutoff = max_date + pd.Timedelta(days=1)

    snap = build_feature_snapshot(clean, final_cutoff, horizon_days, with_target=False)
    if len(snap) == 0:
        raise ValueError("No eligible customer purchase history found to score.")

    insufficient_flags = (
        (snap["frequency"].to_numpy(dtype=float) < 2)
        | (snap["tenure_days"].to_numpy(dtype=float) < 14)
    ).tolist()
    insufficient_history_map = dict(zip(snap["customer_id"].astype(str).tolist(), insufficient_flags))

    eval_records: List[Dict[str, Any]] = []
    test_cutoff = max_date - pd.Timedelta(days=horizon_days - 1)
    val_cutoff = test_cutoff - pd.Timedelta(days=horizon_days)

    if span_days >= 3 * horizon_days and val_cutoff > min_date + pd.Timedelta(days=45):
        train_span_end = val_cutoff - pd.Timedelta(days=horizon_days)
        train_start = min_date + pd.Timedelta(days=30)
        if train_span_end > train_start:
            cutoffs = pd.date_range(
                train_start,
                train_span_end,
                periods=min(3, max(1, (train_span_end - train_start).days // 30)),
            )
        elif val_cutoff - pd.Timedelta(days=horizon_days) > min_date + pd.Timedelta(days=14):
            cutoffs = [val_cutoff - pd.Timedelta(days=horizon_days)]
        else:
            cutoffs = []

        train_parts = [
            build_feature_snapshot(clean, c, horizon_days, with_target=True) for c in cutoffs
        ]
        non_empty_parts = [part for part in train_parts if len(part) > 0]
        train_df = (
            pd.concat(non_empty_parts, ignore_index=True) if non_empty_parts else pd.DataFrame()
        )
        val_df = build_feature_snapshot(clean, val_cutoff, horizon_days, with_target=True)
        test_df = build_feature_snapshot(clean, test_cutoff, horizon_days, with_target=True)

        if len(train_df) >= 20 and len(val_df) >= 15 and len(test_df) >= 15:
            _notify("training")
            best_params, tuning_trials, best_rf_model = _tune_random_forest_with_model(
                train_df, val_df
            )
            val_candidates: Dict[str, Any] = {
                GRADIENT_BOOSTING_NAME: fit_gradient_boosting(train_df),
                MODEL_NAME: best_rf_model,
                BGNBD_BASELINE_NAME: fit_bgnbd_gamma_gamma(train_df, horizon_days),
            }

            _notify("evaluating")
            val_preds_map = {
                name: pd.Series(est.predict(val_df[FEATURE_COLUMNS]), index=val_df.index)
                for name, est in val_candidates.items()
            }
            val_maes = {
                name: compute_eval_metrics(val_df[TARGET_COLUMN], pred)["MAE"]
                for name, pred in val_preds_map.items()
            }
            # Select strictly on earlier validation MAE (tie-break: GBR -> RF -> BG/NBD).
            selected_model_name = min(val_maes, key=val_maes.get)
            val_preds = val_preds_map[selected_model_name]
            conformal_half_width = compute_conformal_half_width(
                val_df[TARGET_COLUMN], val_preds, alpha=0.20
            )
            eval_records.extend(
                _evaluate_online_split(
                    "validation",
                    val_df,
                    val_candidates[selected_model_name],
                    horizon_days,
                    train_df_for_baselines=train_df,
                    candidate_predictions=val_preds_map,
                    selected_model_name=selected_model_name,
                )
            )

            trainval_df = pd.concat([train_df, val_df], ignore_index=True)
            test_candidates: Dict[str, Any] = {
                GRADIENT_BOOSTING_NAME: fit_gradient_boosting(trainval_df),
                MODEL_NAME: fit_random_forest(trainval_df, **best_params),
                BGNBD_BASELINE_NAME: fit_bgnbd_gamma_gamma(trainval_df, horizon_days),
            }
            test_preds_map = {
                name: pd.Series(est.predict(test_df[FEATURE_COLUMNS]), index=test_df.index)
                for name, est in test_candidates.items()
            }
            test_model = test_candidates[selected_model_name]
            eval_records.extend(
                _evaluate_online_split(
                    "test",
                    test_df,
                    test_model,
                    horizon_days,
                    train_df_for_baselines=trainval_df,
                    candidate_predictions=test_preds_map,
                    selected_model_name=selected_model_name,
                )
            )

            test_point, test_low, test_high = predict_with_conformal_intervals(
                test_model, test_df, half_width=conformal_half_width
            )
            actual_test = test_df[TARGET_COLUMN]
            if holdout_callback is not None:
                # Offline comparisons must use these predictions, before the final refit.
                holdout_callback(trainval_df, test_df, test_point)
            interval_coverage = round(
                float(((actual_test >= test_low) & (actual_test <= test_high)).mean()), 4
            )
            gains = compute_gains_and_lift(
                actual_test, test_point, stage="test", model_name=selected_model_name
            )
            spearman_rho = compute_spearman_rank(actual_test, test_point)
            bootstrap_checks = [
                b
                for b in (
                    bootstrap_model_vs_baseline(
                        actual_test,
                        test_point,
                        baseline_prev90(test_df),
                        baseline_name="baseline_prev90",
                    ),
                    bootstrap_model_vs_baseline(
                        actual_test,
                        test_point,
                        baseline_rate(test_df, horizon_days),
                        baseline_name="baseline_rate",
                    ),
                )
                if b is not None
            ]
            classifier_vs_rules = evaluate_purchase_classifier_vs_rules(trainval_df, test_df)
            global_importance, drivers_by_customer = compute_permutation_drivers(
                test_model, test_df, snap
            )

            all_labelled = pd.concat([trainval_df, test_df], ignore_index=True)
            if selected_model_name == GRADIENT_BOOSTING_NAME:
                final_model: Any = fit_gradient_boosting(all_labelled)
                selected_params = {
                    "loss": "huber",
                    "n_estimators": 120,
                    "max_depth": 2,
                    "min_samples_leaf": 5,
                }
            elif selected_model_name == BGNBD_BASELINE_NAME:
                final_model = fit_bgnbd_gamma_gamma(all_labelled, horizon_days)
                selected_params = final_model.get_params()
            else:
                final_model = fit_random_forest(all_labelled, **best_params)
                selected_params = best_params
            snap_point, snap_low, snap_high = predict_with_conformal_intervals(
                final_model, snap, half_width=conformal_half_width
            )
            pred_series = pd.Series(snap_point.to_numpy(), index=snap["customer_id"])
            intervals_by_customer = {
                str(cid): (round(float(lo), 2), round(float(hi), 2))
                for cid, lo, hi in zip(snap["customer_id"], snap_low, snap_high)
            }
            rolling_windows = _rolling_backtest(clean, val_cutoff, horizon_days) + [
                {
                    "window": f"val ({val_cutoff.date().isoformat()})",
                    "sampleCount": int(len(val_df)),
                    "mae": round(compute_eval_metrics(val_df[TARGET_COLUMN], val_preds)["MAE"], 2),
                    "rmse": round(compute_eval_metrics(val_df[TARGET_COLUMN], val_preds)["RMSE"], 2),
                },
                {
                    "window": f"test ({test_cutoff.date().isoformat()})",
                    "sampleCount": int(len(test_df)),
                    "mae": round(compute_eval_metrics(actual_test, test_point)["MAE"], 2),
                    "rmse": round(compute_eval_metrics(actual_test, test_point)["RMSE"], 2),
                },
            ]

            return (
                snap,
                pred_series,
                eval_records,
                {
                    "model_name": selected_model_name,
                    "cutoff_date": final_cutoff.date(),
                    "training_cohort_size": int(len(all_labelled)),
                    "evaluation_mode": "out_of_time_rf",
                    "span_days": span_days,
                    "seed": RANDOM_STATE,
                    "fitted_model": final_model,
                    "best_params": selected_params,
                    "tuning_trials": tuning_trials,
                    "intervals_by_customer": intervals_by_customer,
                    "drivers_by_customer": drivers_by_customer,
                    "insufficient_history_by_customer": insufficient_history_map,
                    "diagnostics": {
                        "selectedModel": selected_model_name,
                        "selectionMetric": "validation.MAE",
                        "validationCandidateMae": {k: round(v, 4) for k, v in val_maes.items()},
                        "intervalMethod": "split_conformal_80",
                        "intervalHalfWidth": round(conformal_half_width, 4),
                        "gainsLift": gains,
                        "spearmanRank": spearman_rho,
                        "intervalCoverage80": interval_coverage,
                        "bootstrapComparisons": bootstrap_checks,
                        "classifierVsRules": classifier_vs_rules,
                        "permutationImportance": global_importance,
                        "rollingWindows": rolling_windows,
                        "tuningTrials": tuning_trials,
                        "insufficientHistoryCount": sum(
                            1 for flag in insufficient_history_map.values() if flag
                        ),
                    },
                },
            )

    if span_days >= horizon_days + 45:
        single_test_cutoff = max_date - pd.Timedelta(days=horizon_days - 1)
        # Keep the complete training target window before the test period.
        single_train_cutoff = min(
            min_date + pd.Timedelta(days=(single_test_cutoff - min_date).days // 2),
            single_test_cutoff - pd.Timedelta(days=horizon_days),
        )
        if single_train_cutoff >= min_date + pd.Timedelta(days=21):
            tr_df = build_feature_snapshot(clean, single_train_cutoff, horizon_days, with_target=True)
            te_df = build_feature_snapshot(clean, single_test_cutoff, horizon_days, with_target=True)
            if len(tr_df) >= 15 and len(te_df) >= 10:
                _notify("training")
                split_model = fit_random_forest(tr_df, n_estimators=120, min_samples_leaf=3)
                _notify("evaluating")
                eval_records.extend(
                    _evaluate_online_split(
                        "test",
                        te_df,
                        split_model,
                        horizon_days,
                        train_df_for_baselines=tr_df,
                    )
                )
                te_point, te_low, te_high = predict_with_intervals(split_model, te_df)
                actual_te = te_df[TARGET_COLUMN]
                interval_coverage = round(
                    float(((actual_te >= te_low) & (actual_te <= te_high)).mean()), 4
                )
                gains = compute_gains_and_lift(
                    actual_te, te_point, stage="test", model_name=MODEL_NAME
                )
                spearman_rho = compute_spearman_rank(actual_te, te_point)
                bootstrap_checks = [
                    b
                    for b in (
                        bootstrap_model_vs_baseline(
                            actual_te,
                            te_point,
                            baseline_prev90(te_df),
                            baseline_name="baseline_prev90",
                        ),
                    )
                    if b is not None
                ]
                classifier_vs_rules = evaluate_purchase_classifier_vs_rules(tr_df, te_df)
                global_importance, drivers_by_customer = compute_permutation_drivers(
                    split_model, te_df, snap
                )

                all_labelled = pd.concat([tr_df, te_df], ignore_index=True)
                final_model = fit_random_forest(all_labelled, n_estimators=120, min_samples_leaf=3)
                snap_point, snap_low, snap_high = predict_with_intervals(final_model, snap)
                pred_series = pd.Series(snap_point.to_numpy(), index=snap["customer_id"])
                intervals_by_customer = {
                    str(cid): (round(float(lo), 2), round(float(hi), 2))
                    for cid, lo, hi in zip(snap["customer_id"], snap_low, snap_high)
                }
                return (
                    snap,
                    pred_series,
                    eval_records,
                    {
                        "model_name": MODEL_NAME,
                        "cutoff_date": final_cutoff.date(),
                        "training_cohort_size": int(len(all_labelled)),
                        "evaluation_mode": "single_split_rf",
                        "span_days": span_days,
                        "seed": RANDOM_STATE,
                        "fitted_model": final_model,
                        "tuning_trials": [],
                        "intervals_by_customer": intervals_by_customer,
                        "drivers_by_customer": drivers_by_customer,
                        "insufficient_history_by_customer": insufficient_history_map,
                        "diagnostics": {
                            "gainsLift": gains,
                            "spearmanRank": spearman_rho,
                            "intervalCoverage80": interval_coverage,
                            "bootstrapComparisons": bootstrap_checks,
                            "classifierVsRules": classifier_vs_rules,
                            "permutationImportance": global_importance,
                            "rollingWindows": [],
                            "tuningTrials": [],
                            "insufficientHistoryCount": sum(
                                1 for flag in insufficient_history_map.values() if flag
                            ),
                        },
                    },
                )

    _notify("training")
    pred_values = baseline_rate(snap, horizon_days)
    pred_series = pd.Series(pred_values.to_numpy(), index=snap["customer_id"])
    return (
        snap,
        pred_series,
        eval_records,
        {
            "model_name": "RunRateBaseline",
            "cutoff_date": final_cutoff.date(),
            "training_cohort_size": int(len(snap)),
            "evaluation_mode": "run_rate_short_history",
            "span_days": span_days,
            "seed": RANDOM_STATE,
            "fitted_model": None,
            "tuning_trials": [],
            "intervals_by_customer": {},
            "drivers_by_customer": {},
            "insufficient_history_by_customer": insufficient_history_map,
            "diagnostics": {
                "gainsLift": [],
                "spearmanRank": None,
                "intervalCoverage80": None,
                "bootstrapComparisons": [],
                "classifierVsRules": None,
                "permutationImportance": [],
                "rollingWindows": [],
                "tuningTrials": [],
                "insufficientHistoryCount": sum(
                    1 for flag in insufficient_history_map.values() if flag
                ),
            },
        },
    )
