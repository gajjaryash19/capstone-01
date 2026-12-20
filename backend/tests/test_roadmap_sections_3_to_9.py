"""Unit and contract tests for Roadmap Sections 3, 4, 5, 6, and 9 features."""
from __future__ import annotations

import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient
import numpy as np
import pandas as pd

from backend.app.core.cache import TTLCache
from backend.app.main import app
from backend.app.services.customer_service import sanitize_csv_cell
from backend.app.services.model_artifact_service import save_model_artifact
from clv_core.cleaning import clean_csv_transactions
from clv_core.models import (
    BGNBD_BASELINE_NAME,
    LINEAR_BASELINE_NAME,
    train_and_predict_clv,
)
from scripts.check_openapi import main as check_openapi_main
from scripts.check_secrets import scan_repo
from backend.tests.test_auth_and_isolation import _sign_es256_token, isolated_auth_db, jwks_server  # noqa: F401


def _make_rich_history_df() -> pd.DataFrame:
    rng = np.random.default_rng(7)
    start = pd.Timestamp("2024-02-01")
    rows = []
    for idx in range(1, 45):
        cid = f"SHOP-{idx:03d}"
        n_orders = 1 if idx <= 3 else 14
        for step in range(n_orders):
            dt = start + pd.Timedelta(days=step * 42 + int(rng.integers(0, 6)))
            if dt > pd.Timestamp("2025-11-20"):
                continue
            rows.append(
                {
                    "cid": cid,
                    "dt": dt.date().isoformat(),
                    "inv": f"INV-{idx}-{step}",
                    "amt": f"{80.0 + idx * 3.0 + float(rng.uniform(0, 20)):.2f}",
                    "prod": "Espresso Roast" if idx % 2 == 0 else "Ceramic Mug",
                }
            )
            if idx % 7 == 0 and step == 4:
                rows.append(
                    {
                        "cid": cid,
                        "dt": (dt + pd.Timedelta(days=2)).date().isoformat(),
                        "inv": f"C-INV-{idx}-{step}",
                        "amt": "-25.00",
                        "prod": "Ceramic Mug",
                    }
                )
    return pd.DataFrame(rows)


def test_ml_upgrades_baselines_intervals_gains_bootstrap_and_drivers(tmp_path):
    raw = _make_rich_history_df()
    clean, _ = clean_csv_transactions(
        raw,
        {
            "customerId": "cid",
            "invoiceDate": "dt",
            "invoiceId": "inv",
            "amountMode": "line_total",
            "amountColumn": "amt",
            "productColumn": "prod",
        },
    )
    stages: list[str] = []
    snap, pred_series, eval_records, meta = train_and_predict_clv(
        clean, horizon_days=90, stage_callback=stages.append
    )

    assert stages == ["features", "training", "evaluating"]
    assert meta["evaluation_mode"] == "out_of_time_rf"
    assert meta["seed"] == 42

    metric_names = {r["metric_name"] for r in eval_records}
    assert f"{LINEAR_BASELINE_NAME}.MAE" in metric_names
    assert f"{BGNBD_BASELINE_NAME}.MAE" in metric_names
    assert "baseline_zero.MAE" in metric_names

    diag = meta["diagnostics"]
    assert len(diag["gainsLift"]) == 10
    assert diag["spearmanRank"] is not None
    assert 0.0 <= diag["intervalCoverage80"] <= 1.0
    assert len(diag["bootstrapComparisons"]) >= 1
    assert diag["classifierVsRules"] is not None
    assert len(diag["permutationImportance"]) > 0
    assert len(diag["tuningTrials"]) == 4
    assert diag["insufficientHistoryCount"] >= 3

    # Verify intervals & drivers per customer
    assert len(meta["intervals_by_customer"]) == len(snap)
    for cid, (lo, hi) in meta["intervals_by_customer"].items():
        pt = float(pred_series[cid])
        assert lo <= pt <= hi
    assert len(meta["drivers_by_customer"]) == len(snap)

    # Verify model artifact persistence
    artifact = save_model_artifact(
        owner_id="user-1",
        model_run_id="run-test-1",
        fitted_model=meta["fitted_model"],
        metadata={"seed": meta["seed"]},
        artifacts_root=tmp_path,
    )
    assert artifact is not None
    assert Path(artifact["artifact_path"]).is_file()
    assert len(artifact["artifact_hash"]) == 64
    assert artifact["artifact_size_bytes"] > 0


def test_request_id_header_formula_sanitization_cache_and_secret_scan():
    client = TestClient(app)
    resp = client.get("/api/v1/system", headers={"X-Request-ID": "trace-abc-123"})
    assert resp.status_code == 200
    assert resp.headers.get("X-Request-ID") == "trace-abc-123"

    auto_resp = client.get("/api/v1/system")
    assert auto_resp.status_code == 200
    assert auto_resp.headers.get("X-Request-ID")

    assert sanitize_csv_cell("=CMD()") == "'=CMD()"
    assert sanitize_csv_cell("+SUM(A1)") == "'+SUM(A1)"
    assert sanitize_csv_cell("-100") == "'-100"
    assert sanitize_csv_cell("@evil") == "'@evil"
    assert sanitize_csv_cell("Alice") == "Alice"

    now = [10.0]
    cache = TTLCache(clock=lambda: now[0])
    cache.set(("u1", "ds1", "all"), {"ok": True}, ttl_seconds=30)
    assert cache.get(("u1", "ds1", "all"), ttl_seconds=30) == {"ok": True}
    now[0] = 41.0
    assert cache.get(("u1", "ds1", "all"), ttl_seconds=30) is None

    assert scan_repo() == []
    assert check_openapi_main() == 0


def test_second_retail_dataset_validation_script():
    pipeline_dir = Path(__file__).resolve().parents[2] / "ml" / "src"
    if str(pipeline_dir) not in sys.path:
        sys.path.insert(0, str(pipeline_dir))
    import validate_second_dataset  # noqa: E402

    result = validate_second_dataset.run_validation()
    assert result["customers"] == 120
    assert result["evaluation_mode"] == "out_of_time_rf"
    assert "RandomForestRegressor.MAE" in result["test_mae_by_model"]
    assert f"{BGNBD_BASELINE_NAME}.MAE" in result["test_mae_by_model"]


def test_worker_cancel_retry_export_runs_schedule_and_team_sharing(isolated_auth_db, monkeypatch):
    from backend.app.core.config import settings
    from backend.app.core.rate_limit import reset_upload_rate_limiter
    from backend.app.worker import process_one_queued_job

    reset_upload_rate_limiter()
    monkeypatch.setattr(settings, "use_external_worker", True)

    client, test_sessions, base_url, private_pem = isolated_auth_db
    headers = {"Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub='user-w3')}"}

    raw = _make_rich_history_df()
    csv_text = raw.to_csv(index=False)

    # 1. Enqueue upload with external worker mode -> stays queued, then cancel -> cancelled
    q_res = client.post(
        "/api/v1/uploads/analyze",
        headers=headers,
        json={
            "filename": "cancel_me.csv",
            "csvText": csv_text,
            "currency": "EUR",
            "horizonDays": 90,
            "mapping": {
                "customerId": "cid",
                "invoiceDate": "dt",
                "invoiceId": "inv",
                "amountMode": "line_total",
                "amountColumn": "amt",
                "productColumn": "prod",
            },
        },
    )
    assert q_res.status_code == 202
    job_id = q_res.json()["jobId"]
    assert q_res.json()["status"] == "queued"

    cancel_res = client.post(f"/api/v1/uploads/{job_id}/cancel", headers=headers)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"

    # 2. Retry re-queues the job, then external worker processes it end-to-end
    retry_res = client.post(f"/api/v1/uploads/{job_id}/retry", headers=headers)
    assert retry_res.status_code == 202
    assert retry_res.json()["status"] == "queued"

    assert process_one_queued_job(test_sessions, worker_id="test-worker-1") is True

    done_job = client.get(f"/api/v1/uploads/{job_id}", headers=headers).json()
    assert done_job["status"] == "completed"
    assert done_job["stage"] == "completed"

    # 3. Model evaluation diagnostics & run history
    eval_res = client.get(f"/api/v1/model/evaluation?datasetId={job_id}", headers=headers).json()
    assert eval_res["diagnostics"] is not None
    assert len(eval_res["diagnostics"]["gainsLift"]) == 10
    runs_res = client.get(f"/api/v1/model/runs?datasetId={job_id}", headers=headers).json()
    assert len(runs_res["runs"]) == 1
    assert runs_res["runs"][0]["seed"] == 42

    # 4. Summary exposes top products when productColumn mapped
    summary_res = client.get(f"/api/v1/summary?datasetId={job_id}", headers=headers).json()
    assert summary_res["topProducts"] is not None
    assert len(summary_res["topProducts"]["topSelling"]) >= 1

    # 5. Customer detail exposes intervals, permutation drivers, and insufficientHistory
    detail_res = client.get(f"/api/v1/customers/SHOP-001?datasetId={job_id}", headers=headers).json()
    assert detail_res["prediction"]["confidenceLow"] is not None
    assert detail_res["prediction"]["insufficientHistory"] is True
    assert len(detail_res["prediction"]["drivers"]) == 3

    # 6. Formula-safe backend CSV export
    csv_export = client.get(f"/api/v1/datasets/{job_id}/export/customers.csv", headers=headers)
    assert csv_export.status_code == 200
    assert "text/csv" in csv_export.headers["content-type"]
    assert "SHOP-001" in csv_export.text

    # 7. Auto-retrain schedule update & Workspace team sharing
    patch_ds = client.patch(
        f"/api/v1/datasets/{job_id}",
        headers=headers,
        json={"retrainSchedule": "weekly"},
    )
    assert patch_ds.status_code == 200
    assert patch_ds.json()["retrainSchedule"] == "weekly"

    invite_res = client.post(
        "/api/v1/workspace/members",
        headers=headers,
        json={"email": "partner@shop.example", "role": "editor"},
    )
    assert invite_res.status_code == 201
    member_id = invite_res.json()["id"]
    members_list = client.get("/api/v1/workspace/members", headers=headers).json()["members"]
    assert len(members_list) == 1
    del_member = client.delete(f"/api/v1/workspace/members/{member_id}", headers=headers)
    assert del_member.status_code == 204
