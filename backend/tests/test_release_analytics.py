"""Independent small-sample checks for shared financial and statistical helpers."""
from types import SimpleNamespace

import numpy as np
import pandas as pd
import pytest

from backend.app.services.csv_upload_service import _summarize_top_products
from backend.app.services.drift_service import detect_upload_drift
from clv_core import models
from clv_core.config import FEATURE_COLUMNS, TARGET_COLUMN

pytestmark = pytest.mark.unit


@pytest.fixture
def constant():
    frame = pd.DataFrame({col: [1.0] * 12 for col in FEATURE_COLUMNS})
    frame["customer_id"] = [str(i) for i in frame.index]
    frame[TARGET_COLUMN] = -4.0
    return frame


def test_signed_ridge_and_small_benchmark_fallback(constant):
    ridge = models.fit_ridge_baseline(constant)
    np.testing.assert_allclose(ridge.predict(constant[FEATURE_COLUMNS]), -4)
    constant["net_revenue"] = -12.0
    assert (models.fit_predict_bgnbd_gamma_gamma(constant.head(4), constant) == -12).all()
    with pytest.raises(KeyError):
        models.fit_ridge_baseline(constant.drop(columns=[FEATURE_COLUMNS[0]]))


def test_constant_history_has_no_customer_specific_drivers(constant):
    model = SimpleNamespace(feature_importances_=np.zeros(len(FEATURE_COLUMNS)))
    _, local = models.compute_permutation_drivers(model, None, constant)
    assert local == {cid: [] for cid in constant.customer_id}


def test_signed_prediction_interval_order_and_scale(constant):
    trees = [SimpleNamespace(predict=lambda x, v=v: np.full(len(x), v)) for v in (-10, 0)]
    point, low, high = models.predict_with_intervals(
        SimpleNamespace(estimators_=trees), constant, residual_scale=2
    )
    np.testing.assert_allclose([point, low, high], np.full((3, len(point)), [[-5], [-11], [1]]))


@pytest.mark.parametrize("scale", [-1, np.nan, np.inf])
def test_invalid_interval_scale_is_rejected(constant, scale):
    model = SimpleNamespace(estimators_=[SimpleNamespace(predict=lambda x: np.zeros(len(x)))])
    with pytest.raises(ValueError, match="residual_scale"):
        models.predict_with_intervals(model, constant, residual_scale=scale)


def test_bootstrap_paired_gain_and_sample_floor():
    actual = pd.Series(range(-5, 5))
    result = models.bootstrap_model_vs_baseline(actual, actual, actual + 3, baseline_name="fixed")
    assert result["significant"] and result["pModelBetter"] == 1
    assert result["ciLow"] == result["meanImprovement"] == result["ciHigh"] == 3
    assert models.bootstrap_model_vs_baseline(
        actual[:9], actual[:9], actual[:9], baseline_name="fixed"
    ) is None


@pytest.mark.parametrize("bad", [[0], [np.nan] * 10, [np.inf] * 10])
def test_invalid_bootstrap_pairs_are_rejected(bad):
    actual = pd.Series(range(10))
    with pytest.raises(ValueError):
        models.bootstrap_model_vs_baseline(actual, pd.Series(bad), actual, baseline_name="zero")


def test_ranks_and_net_revenue_capture():
    a = pd.Series([1, 1, 2, 3])
    assert models.compute_spearman_rank(a, -a) == -1
    assert models.compute_spearman_rank(a, a * 0) is None
    for total, expected in [(10, 1.0), (0, None), (-10, None)]:
        actual = pd.Series([total / 10] * 10)
        rows = models.compute_gains_and_lift(actual, actual, stage="test", model_name="tied")
        assert len(rows) == 10
        assert rows[-1]["cumulativeRevenueCapture"] == expected
        assert rows[-1]["liftVsRandom"] == expected


@pytest.mark.parametrize("aov,alert", [(100, False), (134.99, False), (135, True), (65, True)])
def test_drift_boundary_ignores_missing_comparison_fields(aov, alert):
    run = SimpleNamespace(model_run_id="prev", dataset_id="d",
                          evaluation_summary='{"cohort_profile":{"mean_aov":100,"mean_frequency":2}}')
    db = SimpleNamespace(scalars=lambda query: SimpleNamespace(all=lambda: [run]))
    report = detect_upload_drift(db, owner_id="a", current_dataset_id="b",
                                 current_profile={"mean_aov": aov})
    assert report["hasDrift"] is alert
    assert all(row["metric"] == "mean_aov" for row in report["alerts"])


def test_product_returns_do_not_inflate_sales_or_invoice_count():
    frame = pd.DataFrame({
        "product_name": ["A", "A", "A", None], "invoice": ["1", "1", "2", "3"],
        "line_revenue": [10, 5, -4, 100], "is_cancellation": [False, False, True, False],
    })
    assert _summarize_top_products(frame) == {
        "topSelling": [{"product": "A", "revenue": 15, "orders": 1}],
        "highReturn": [{"product": "A", "returnAmount": 4, "returnLines": 1}],
    }
    assert _summarize_top_products(frame.drop(columns="product_name")) is None


def test_conformal_intervals_and_validation_bounds(constant):
    pred = pd.Series(np.zeros(len(constant)), index=constant.index)
    actual = pd.Series(np.arange(1, len(constant) + 1, dtype=float), index=constant.index)
    hw = models.compute_conformal_half_width(actual, pred, alpha=0.20)
    assert hw == pytest.approx(np.quantile(actual, 11.0 / 12.0))
    est = SimpleNamespace(predict=lambda x: np.full(len(x), 5.0))
    pt, lo, hi = models.predict_with_conformal_intervals(est, constant, half_width=hw)
    assert (lo <= pt).all() and (pt <= hi).all()
    np.testing.assert_allclose(hi - lo, 2.0 * hw)
    for bad in (-1.0, np.nan, np.inf):
        with pytest.raises(ValueError, match="half_width"):
            models.predict_with_conformal_intervals(est, constant, half_width=bad)
    with pytest.raises(ValueError, match="alpha"):
        models.compute_conformal_half_width(actual, pred, alpha=1.0)


def test_bgnbd_model_supports_joblib_roundtrip_and_scoring(constant, tmp_path):
    import joblib

    est = models.fit_bgnbd_gamma_gamma(constant.head(4), horizon_days=90)
    path = tmp_path / "bgnbd.joblib"
    joblib.dump(est, path)
    loaded = joblib.load(path)
    np.testing.assert_allclose(loaded.predict(constant[FEATURE_COLUMNS]), est.predict(constant[FEATURE_COLUMNS]))
    assert "horizon_days" in loaded.get_params()
    assert loaded.score(constant[FEATURE_COLUMNS], constant[TARGET_COLUMN]) == 0.0
    assert loaded.feature_importances_.shape == (len(FEATURE_COLUMNS),)
    global_imp, local = models.compute_permutation_drivers(loaded, constant, constant)
    assert len(global_imp) == len(FEATURE_COLUMNS)
    assert set(local) == set(constant.customer_id)
    assert loaded.fit(constant.head(4)) is loaded


def test_validation_model_selection_records_winner_and_conformal_diagnostics():
    rng = np.random.default_rng(11)
    start = pd.Timestamp("2024-01-01")
    rows = []
    for idx in range(40):
        for step in range(14):
            dt = start + pd.Timedelta(days=step * 38 + int(rng.integers(0, 5)))
            if dt <= pd.Timestamp("2025-10-15"):
                rows.append((f"C{idx:03d}", f"I-{idx}-{step}", dt, float(20 + (idx % 5) * 30), False))
    clean = pd.DataFrame(rows, columns=["customer_id", "invoice", "invoice_date", "line_revenue", "is_cancellation"])
    snap, preds, records, meta = models.train_and_predict_clv(clean, horizon_days=90)
    diag = meta["diagnostics"]
    candidates = {models.GRADIENT_BOOSTING_NAME, models.MODEL_NAME, models.BGNBD_BASELINE_NAME}
    assert meta["model_name"] in candidates
    assert diag["selectedModel"] == meta["model_name"]
    assert diag["selectionMetric"] == "validation.MAE"
    assert diag["intervalMethod"] == "split_conformal_80"
    assert set(diag["validationCandidateMae"]) == candidates
    assert meta["fitted_model"] is not None
    assert len(preds) == len(snap)
    val_selected_mae = min(diag["validationCandidateMae"].values())
    assert diag["validationCandidateMae"][meta["model_name"]] == pytest.approx(val_selected_mae)
    non_baseline_test = {
        r["metric_name"] for r in records if r["split_name"] == "test" and not r["is_baseline"]
    }
    assert all(name.startswith(meta["model_name"] + ".") for name in non_baseline_test)
    assert f"{models.GRADIENT_BOOSTING_NAME}.MAE" in {r["metric_name"] for r in records}
    assert f"{models.MODEL_NAME}.MAE" in {r["metric_name"] for r in records}
    assert f"{models.BGNBD_BASELINE_NAME}.MAE" in {r["metric_name"] for r in records}
