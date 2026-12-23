from datetime import date, timedelta

import pytest

from backend.app.core.config import settings
from backend.app.services.csv_upload_service import preview_csv
from backend.tests.test_backend_contract import backend_db  # noqa: F401


def _generate_long_history_csv() -> str:
    lines = ["client_id,order_no,purchased_at,order_total,region,full_name"]
    start = date(2025, 1, 1)
    # 36 customers across 320 days so out-of-time train/val/test splits all have >= 20 rows
    for idx in range(1, 37):
        cid = f"CUST-{idx:03d}"
        region = "United Kingdom" if idx % 2 == 0 else "Germany"
        name = f"Account {idx}"
        for step in range(0, 321, 32):
            tx_date = start + timedelta(days=step + (idx % 5))
            if tx_date > date(2025, 11, 25):
                continue
            amount = 120.0 + (idx * 5) + (step * 0.25)
            lines.append(f"{cid},ORD-{idx}-{step},{tx_date.isoformat()},{amount:.2f},{region},{name}")
        if idx % 6 == 0:
            ret_date = start + timedelta(days=200)
            lines.append(f"{cid},C-ORD-{idx},{ret_date.isoformat()},-25.00,{region},{name}")
    return "\n".join(lines)


def test_csv_preview_suggests_mapping_and_rejects_empty(backend_db):
    client, _ = backend_db

    res = client.post(
        "/api/v1/uploads/preview",
        json={
            "filename": "sales.csv",
            "csvText": "client_id,purchased_at,order_total,region\nA1,2025-05-01,£45.50,UK\nA2,2025-05-03,120.00,FR\n",
        },
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["totalRows"] == 2
    assert payload["suggestedMapping"]["customerId"] == "client_id"
    assert payload["suggestedMapping"]["invoiceDate"] == "purchased_at"
    assert payload["suggestedMapping"]["amountColumn"] == "order_total"
    assert payload["suggestedMapping"]["amountMode"] == "line_total"
    assert payload["suggestedMapping"]["countryColumn"] == "region"

    qty_res = client.post(
        "/api/v1/uploads/preview",
        json={
            "filename": "retail.csv",
            "csvText": "CustomerID,InvoiceNo,InvoiceDate,Quantity,UnitPrice\n10,INV1,2025-01-02,3,12.5\n",
        },
    )
    assert qty_res.status_code == 200
    assert qty_res.json()["suggestedMapping"]["amountMode"] == "quantity_x_price"
    assert qty_res.json()["suggestedMapping"]["quantityColumn"] == "Quantity"
    assert qty_res.json()["suggestedMapping"]["unitPriceColumn"] == "UnitPrice"

    empty_res = client.post(
        "/api/v1/uploads/preview",
        json={"filename": "empty.csv", "csvText": "   \n"},
    )
    assert empty_res.status_code == 422


def test_csv_analyze_long_history_trains_rf_and_populates_all_endpoints(backend_db, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "model_artifacts_dir", str(tmp_path))
    client, _ = backend_db
    csv_text = _generate_long_history_csv()

    analyze_res = client.post(
        "/api/v1/uploads/analyze",
        json={
            "filename": "custom_orders.csv",
            "csvText": csv_text,
            "currency": "USD",
            "horizonDays": 90,
            "mapping": {
                "customerId": "client_id",
                "invoiceDate": "purchased_at",
                "invoiceId": "order_no",
                "amountMode": "line_total",
                "amountColumn": "order_total",
                "countryColumn": "region",
                "customerNameColumn": "full_name",
            },
        },
    )
    assert analyze_res.status_code == 202
    job_id = analyze_res.json()["jobId"]

    job_res = client.get(f"/api/v1/uploads/{job_id}")
    assert job_res.status_code == 200
    job = job_res.json()
    assert job["status"] == "completed"
    assert job["customersProcessed"] == 36
    assert job["evaluationMode"] == "out_of_time_rf"
    assert len(list(tmp_path.glob("*/*.joblib"))) == 1

    summary = client.get("/api/v1/summary").json()
    assert summary["currency"] == "USD"
    assert summary["totalCustomers"] == 36
    assert len(summary["segmentHealth"]) >= 1
    assert len(summary["actionableInsights"]) >= 1

    customers = client.get("/api/v1/customers?pageSize=10").json()
    assert customers["total"] == 36
    assert customers["items"][0]["segment"] is not None

    evaluation = client.get("/api/v1/model/evaluation").json()
    assert evaluation["status"] == "completed"
    assert evaluation["currency"] == "USD"
    assert "test" in evaluation["splits"]
    expected_comparisons = sum(
        1
        for metric in evaluation["splits"]["test"]
        if metric["isBaseline"]
        and metric["metricName"].rsplit(".", 1)[-1].upper() in {"MAE", "RMSE"}
    )
    assert len(evaluation["comparison"]) == expected_comparisons
    assert {item["metric"] for item in evaluation["comparison"]} == {"MAE", "RMSE"}

    jobs_list = client.get("/api/v1/uploads").json()
    assert len(jobs_list) >= 1
    assert jobs_list[0]["jobId"] == job_id


def test_csv_analyze_short_history_falls_back_cleanly_and_404_unknown_job(backend_db):
    client, _ = backend_db

    short_csv = (
        "customer,date,amount\n"
        "U1,2025-10-01,100\n"
        "U1,2025-10-15,50\n"
        "U2,2025-10-10,200\n"
    )
    res = client.post(
        "/api/v1/uploads/analyze",
        json={
            "filename": "short.csv",
            "csvText": short_csv,
            "currency": "EUR",
            "horizonDays": 90,
            "mapping": {
                "customerId": "customer",
                "invoiceDate": "date",
                "amountMode": "line_total",
                "amountColumn": "amount",
            },
        },
    )
    assert res.status_code == 202
    job = client.get(f"/api/v1/uploads/{res.json()['jobId']}").json()
    assert job["status"] == "completed"
    assert job["evaluationMode"] == "run_rate_short_history"
    assert job["customersProcessed"] == 2

    summary = client.get("/api/v1/summary").json()
    assert summary["currency"] == "EUR"
    assert summary["totalCustomers"] == 2
    alias = client.get("/api/v1/dashboard/summary")
    assert alias.status_code == 200
    assert alias.json() == summary
    assert summary["modelMetadata"]["evaluationStatus"] == "not_available"

    missing_res = client.get("/api/v1/uploads/does-not-exist")
    assert missing_res.status_code == 404


@pytest.mark.parametrize("sep", [",", ";", "\t", "|"])
def test_preview_counts_logical_records_with_quoted_newlines(sep):
    rows = [
        ["client_id", "notes", "purchased_at", "order_total"],
        ["A1", '"caf\u00e9\nsecond line"', "2025-05-01", "10"],
        ["A2", '"a,b"', "2025-05-02", "-3"],
    ]
    payload = "\ufeff" + "\n".join(sep.join(row) for row in rows)
    preview = preview_csv("orders.csv", payload)
    assert preview.totalRows == len(preview.sampleRows) == 2
    assert [row["notes"] for row in preview.sampleRows] == ["caf\u00e9\nsecond line", "a,b"]
