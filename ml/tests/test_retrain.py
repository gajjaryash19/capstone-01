import sqlite3
from contextlib import closing

import joblib
import pandas as pd
import pytest

import experiment
from intake import file_hash
from retrain import process


def orders(tmp_path, start, end):
    source = tmp_path / f"synthetic-{start}.csv"
    rows = []
    for day in range(start, end, 10):
        for buyer in range(26):
            if (day // 10 + buyer) % 7:
                when = (pd.Timestamp("2020-01-01") + pd.Timedelta(days=day)).date()
                rows.append([f"{buyer:04d}", f"I-{day}-{buyer}", when, buyer + 1 + day % 3, "EUR"])
    pd.DataFrame(rows, columns=["CustomerID", "Invoice", "Date", "Amount", "Currency"]).to_csv(
        source, index=False
    )
    return source


def test_full_retraining_frozen_comparison_and_rollback(tmp_path, monkeypatch):
    output = tmp_path / "runs"
    settings = {"output": output, "store_id": "fixture", "compare": True}
    first = process(orders(tmp_path, 0, 511), **settings)
    assert first["classification"] == "B" and first["trained"]
    previous = output / first["dataset_id"] / "candidate.joblib"
    metadata = joblib.load(previous)["metadata"]
    assert metadata["seed"] == 42 and metadata["horizon_days"] == 90
    assert metadata["data_hash"] == first["history_hash"]
    assert metadata["cutoff_date"] == first["prediction_cutoff"]
    assert first["additional_benchmarks"]["GradientBoostingRegressor"]["MAE"] >= 0
    source = orders(tmp_path, 520, 601)
    second = process(source, **settings)
    assert second["classification"] == "A" and second["trained"]
    assert second["previous_version"] == first["candidate_version"]
    assert second["test_cutoff"] == first["prediction_cutoff"]
    assert second["history_rows"] == first["clean_rows"] + second["clean_rows"]
    assert "MAE" in second["comparison"]
    if second["comparison"]["MAE"]["change"] > 0:
        assert second["decision"].startswith("Candidate rejected")
    assert max(pd.to_datetime(second["fit_cutoffs"])) + pd.Timedelta(days=90) <= pd.Timestamp(second["test_cutoff"])
    assert process(source, **settings)["new_rows"] == 0
    assert len(list(output.glob("*/candidate.joblib"))) == 2

    def failed(*args, **kwargs):
        raise RuntimeError("simulated training failure")

    monkeypatch.setattr(experiment, "train_and_predict_clv", failed)
    with pytest.raises(RuntimeError, match="simulated"):
        process(orders(tmp_path, 610, 701), **settings)
    with closing(sqlite3.connect(output / "registry.sqlite3")) as db:
        assert db.execute("SELECT count(*) FROM runs").fetchone()[0] == 2
    assert len(list(output.glob("*/history.csv.gz"))) == 2
    assert file_hash(previous) == first["artifact_hash"]


def test_error_improvement_and_zero_denominator():
    old = dict(MAE=100, RMSE=0, Bias=-1, R2=None, Spearman=.3)
    changes = experiment.compare_scores(old, dict(old, MAE=80, Spearman=.5))
    assert changes["MAE"]["improvement_pct"] == 20
    assert "improvement_pct" not in changes["RMSE"]
    assert changes["Spearman"]["change"] == pytest.approx(.2)
