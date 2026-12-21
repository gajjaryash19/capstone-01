import sys
from pathlib import Path

import pandas as pd

from backend.app.db.models import Dataset, ValidationReport, Workspace
from backend.app.ml.clv_trainer import build_feature_snapshot
from backend.app.schemas.upload import CsvColumnMapping
from backend.app.services.csv_upload_service import _clean_transactions
from clv_core.cleaning import clean_csv_transactions
from clv_core.features import build_feature_snapshot as core_build_snapshot
from backend.tests.test_auth_and_isolation import _sign_es256_token, isolated_auth_db, jwks_server  # noqa: F401


def test_clv_core_and_backend_produce_identical_cleaning_and_features():
    """F-07 acceptance: shared core and backend API produce identical cleaned rows and RFM features."""
    pipeline_dir = Path(__file__).resolve().parents[2] / "ml" / "src"
    if str(pipeline_dir) not in sys.path:
        sys.path.insert(0, str(pipeline_dir))
    import features as pipeline_features  # noqa: E402

    raw = pd.DataFrame(
        [
            {"cid": "1001", "dt": "03/04/2025", "inv": "INV-1", "amt": "120.50", "ctry": "UK"},
            {"cid": "1001", "dt": "10/05/2025", "inv": "C-2", "amt": "-20.50", "ctry": "UK"},
            {"cid": "1002", "dt": "15/06/2025", "inv": "INV-3", "amt": "85.00", "ctry": "FR"},
            {"cid": "1001", "dt": "01/08/2025", "inv": "INV-4", "amt": "60.00", "ctry": "UK"},
        ]
    )
    mapping = CsvColumnMapping(
        customerId="cid",
        invoiceDate="dt",
        invoiceId="inv",
        amountMode="line_total",
        amountColumn="amt",
        countryColumn="ctry",
    )

    api_clean, api_notes = _clean_transactions(raw, mapping, date_format="day_first")
    core_clean, core_notes = clean_csv_transactions(raw, mapping, date_format="day_first")
    pd.testing.assert_frame_equal(api_clean, core_clean)
    assert api_notes == core_notes

    cutoff = pd.Timestamp("2025-07-01")
    snap_api = build_feature_snapshot(api_clean, cutoff, 90, with_target=True)
    snap_core = core_build_snapshot(core_clean, cutoff, 90, with_target=True)
    snap_pipeline = pipeline_features.build_snapshot(core_clean, cutoff, 90, with_target=True)
    pd.testing.assert_frame_equal(snap_api, snap_core)
    pd.testing.assert_frame_equal(snap_pipeline, snap_core)


def test_csv_preview_validates_day_first_and_decimal_comma(isolated_auth_db):
    client, _, base_url, private_pem = isolated_auth_db
    token = _sign_es256_token(private_pem, base_url, sub="user-val", role="authenticated")
    headers = {"Authorization": f"Bearer {token}"}

    res = client.post(
        "/api/v1/uploads/preview",
        headers=headers,
        json={
            "filename": "eu_orders.csv",
            "csvText": "cid,dt,amt\nC1,13/04/2025,\"12,50\"\nC1,25/05/2025,\"18,75\"\n",
            "dateFormat": "day_first",
            "decimalSeparator": ",",
            "mapping": {
                "customerId": "cid",
                "invoiceDate": "dt",
                "amountMode": "line_total",
                "amountColumn": "amt",
            },
        },
    )
    assert res.status_code == 200
    report = res.json()["validationReport"]
    assert report is not None
    assert report["cleanRows"] == 2
    assert report["amountSamples"][0]["parsed"] == "12.50"
    assert report["dateSamples"][0]["parsed"] == "2025-04-13"


def test_datasets_switch_update_delete_and_actions_isolation(isolated_auth_db):
    client, test_sessions, base_url, private_pem = isolated_auth_db
    token_a = _sign_es256_token(private_pem, base_url, sub="user-a", role="authenticated")
    token_b = _sign_es256_token(private_pem, base_url, sub="user-b", role="authenticated")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Upload CSV for User A (40+ customers across 200d for rich action queues)
    rows = ["cid,inv,dt,amt,country"]
    for i in range(1, 25):
        rows.append(f"A-{i},O-{i}-1,2025-01-10,{100 + i}.00,UK")
        rows.append(f"A-{i},O-{i}-2,2025-03-05,{120 + i}.00,UK")
        if i <= 8:
            rows.append(f"A-{i},O-{i}-3,2025-09-25,{140 + i}.00,UK")
    csv_text = "\n".join(rows) + "\n"

    upload_res = client.post(
        "/api/v1/uploads/analyze",
        headers=headers_a,
        json={
            "filename": "shop_a.csv",
            "datasetName": "Autumn Shop Orders",
            "csvText": csv_text,
            "currency": "GBP",
            "horizonDays": 90,
            "mapping": {
                "customerId": "cid",
                "invoiceDate": "dt",
                "invoiceId": "inv",
                "amountMode": "line_total",
                "amountColumn": "amt",
                "countryColumn": "country",
            },
        },
    )
    assert upload_res.status_code == 202
    dataset_id = upload_res.json()["jobId"]

    ds_list = client.get("/api/v1/datasets", headers=headers_a)
    assert ds_list.status_code == 200
    payload = ds_list.json()
    assert payload["activeDatasetId"] == dataset_id
    user_ds = next(d for d in payload["datasets"] if d["datasetId"] == dataset_id)
    assert user_ds["name"] == "Autumn Shop Orders"
    assert user_ds["isEditable"] is True

    # Schema v2 tables populated for User A
    db = test_sessions()
    assert db.get(Workspace, "user-a") is not None
    assert db.get(Dataset, ("user-a", dataset_id)) is not None
    vr = db.query(ValidationReport).filter_by(owner_id="user-a", dataset_id=dataset_id).first()
    assert vr is not None
    db.close()

    # Action Center returns real queues scoped to User A dataset
    actions_res = client.get(f"/api/v1/actions?datasetId={dataset_id}", headers=headers_a)
    assert actions_res.status_code == 200
    actions = actions_res.json()
    assert actions["datasetId"] == dataset_id
    assert (
        len(actions["bestGoingQuiet"])
        + len(actions["likelyToBuySoon"])
        + len(actions["sleepingCustomers"])
        > 0
    )

    # Update currency and horizon on User A dataset
    patch_res = client.patch(
        f"/api/v1/datasets/{dataset_id}",
        headers=headers_a,
        json={"currency": "USD", "horizonDays": 120, "name": "Renamed Orders"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["currency"] == "USD"
    assert patch_res.json()["horizonDays"] == 120
    summary_res = client.get(f"/api/v1/summary?datasetId={dataset_id}", headers=headers_a)
    assert summary_res.status_code == 200
    assert summary_res.json()["currency"] == "USD"

    evaluation = client.get(f"/api/v1/model/evaluation?datasetId={dataset_id}", headers=headers_a)
    assert evaluation.status_code == 200
    assert evaluation.json()["horizonDays"] == 90

    # Strict cross-tenant isolation: User B gets 404 when accessing or deleting User A datasetId
    assert client.get(f"/api/v1/summary?datasetId={dataset_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/v1/actions?datasetId={dataset_id}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/datasets/{dataset_id}", headers=headers_b).status_code == 404

    # Delete User A's dataset atomically
    del_res = client.delete(f"/api/v1/datasets/{dataset_id}", headers=headers_a)
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/summary?datasetId={dataset_id}", headers=headers_a).status_code == 404
