import json
from datetime import date
from decimal import Decimal

from sqlalchemy import select

from backend.app.db.models import Customer, CustomerMetric, ModelRun, Prediction
from backend.app.services.importer import PipelineImporter
from backend.app.services.segmentation import classify_rfm_customer, score_snapshot_metrics
from backend.tests.test_backend_contract import backend_db  # noqa: F401


def test_classify_rfm_customer_covers_cohorts_and_probabilities():
    champ = classify_rfm_customer(recency_days=10, frequency=8, historical_revenue=Decimal("5000.00"))
    assert champ.segment == "Champions"
    assert champ.churn_risk == "low"
    assert champ.p_active + champ.churn_probability == Decimal("1.0000")

    loyal = classify_rfm_customer(recency_days=80, frequency=4, historical_revenue=Decimal("1200.00"))
    assert loyal.segment == "Loyal"
    assert loyal.p_active + loyal.churn_probability == Decimal("1.0000")

    promising = classify_rfm_customer(recency_days=30, frequency=1, historical_revenue=Decimal("250.00"))
    assert promising.segment == "Promising"

    at_risk = classify_rfm_customer(recency_days=200, frequency=3, historical_revenue=Decimal("900.00"))
    assert at_risk.segment == "At Risk"
    assert at_risk.churn_risk in {"moderate", "high"}

    needs_attn = classify_rfm_customer(recency_days=120, frequency=1, historical_revenue=Decimal("150.00"))
    assert needs_attn.segment == "Needs Attention"

    dormant = classify_rfm_customer(recency_days=400, frequency=1, historical_revenue=Decimal("80.00"))
    assert dormant.segment == "Dormant"
    assert dormant.churn_risk == "high"
    assert dormant.p_active + dormant.churn_probability == Decimal("1.0000")


def test_scoring_populates_segments_insights_and_preserves_reimport_idempotency(backend_db, tmp_path):
    client, test_sessions = backend_db
    db = test_sessions()

    snapshot = date(2011, 12, 10)
    db.add_all(
        [
            Customer(customer_id="C1"),
            Customer(customer_id="C2"),
            Customer(customer_id="C3"),
            Customer(customer_id="C4"),
            Customer(customer_id="C5"),
        ]
    )
    db.add_all(
        [
            CustomerMetric(
                customer_id="C1",
                snapshot_date=snapshot,
                frequency=10,
                recency_days=12,
                monetary_value=Decimal("400.00"),
                historical_revenue=Decimal("4000.00"),
                total_orders=10,
            ),
            CustomerMetric(
                customer_id="C2",
                snapshot_date=snapshot,
                frequency=1,
                recency_days=25,
                monetary_value=Decimal("200.00"),
                historical_revenue=Decimal("200.00"),
                total_orders=1,
            ),
            CustomerMetric(
                customer_id="C3",
                snapshot_date=snapshot,
                frequency=4,
                recency_days=210,
                monetary_value=Decimal("300.00"),
                historical_revenue=Decimal("1200.00"),
                total_orders=4,
            ),
            CustomerMetric(
                customer_id="C4",
                snapshot_date=snapshot,
                frequency=1,
                recency_days=150,
                monetary_value=Decimal("50.00"),
                historical_revenue=Decimal("-45.00"),
                total_orders=1,
            ),
            CustomerMetric(
                customer_id="C5",
                snapshot_date=snapshot,
                frequency=1,
                recency_days=420,
                monetary_value=Decimal("60.00"),
                historical_revenue=Decimal("60.00"),
                total_orders=1,
            ),
        ]
    )
    db.add(
        ModelRun(
            model_run_id="run-1",
            model_name="RandomForestRegressor",
            version="v1",
            cutoff_date=snapshot,
            horizon_days=90,
            training_cohort_size=5,
            currency="GBP",
        )
    )
    db.flush()
    db.add_all(
        [
            Prediction(customer_id="C1", model_run_id="run-1", predicted_90d_revenue=Decimal("1000.00")),
            Prediction(customer_id="C2", model_run_id="run-1", predicted_90d_revenue=Decimal("180.00")),
            Prediction(customer_id="C3", model_run_id="run-1", predicted_90d_revenue=Decimal("120.00")),
            Prediction(customer_id="C4", model_run_id="run-1", predicted_90d_revenue=Decimal("0.00")),
            Prediction(customer_id="C5", model_run_id="run-1", predicted_90d_revenue=Decimal("20.00")),
        ]
    )
    db.commit()

    # Dry-run rollback leaves rows un-scored
    dry_count = score_snapshot_metrics(db, commit=False)
    assert dry_count == 5
    db.rollback()
    assert db.scalar(select(CustomerMetric.segment).where(CustomerMetric.customer_id == "C1")) is None

    # Actual scoring persists all 5 rows
    updated = score_snapshot_metrics(db)
    assert updated == 5
    assert score_snapshot_metrics(db) == 0
    db.close()

    # Summary endpoint exposes populated segments, tiers, counts, and insights
    res = client.get("/api/v1/summary")
    assert res.status_code == 200
    payload = res.json()
    assert payload["highValueCount"] == 1
    assert payload["atRiskCount"] >= 2
    assert len(payload["segmentHealth"]) == 4
    assert len(payload["tierDistribution"]) == 4
    insight_ids = {item["id"] for item in payload["actionableInsights"]}
    assert {
        "INS-RETENTION-AT-RISK",
        "INS-EXPANSION-CHAMPIONS",
        "INS-GROWTH-PROMISING",
        "INS-RISK-NEGATIVE-NET",
        "INS-EFFICIENCY-DORMANT",
    }.issubset(insight_ids)

    # Customer filter by segment works on scored data
    champ_res = client.get("/api/v1/customers?segment=Champions")
    assert champ_res.status_code == 200
    assert champ_res.json()["total"] == 1
    assert champ_res.json()["items"][0]["id"] == "C1"

    # Re-importing the original export (with null segment/churn_risk) remains idempotent
    metrics_path = tmp_path / "metrics.json"
    predictions_path = tmp_path / "predictions.json"
    metrics_path.write_text(
        json.dumps(
            [
                {
                    "customer_id": "C1",
                    "snapshot_date": "2011-12-10",
                    "frequency": 10,
                    "recency_days": 12,
                    "monetary_value": 400.00,
                    "historical_revenue": 4000.00,
                    "total_orders": 10,
                    "segment": None,
                    "churn_risk": None,
                }
            ]
        ),
        encoding="utf-8",
    )
    predictions_path.write_text(
        json.dumps(
            {
                "model_run": {
                    "model_run_id": "run-1",
                    "model_name": "RandomForestRegressor",
                    "version": "v1",
                    "cutoff_date": "2011-12-10",
                    "horizon_days": 90,
                    "training_cohort_size": 5,
                    "currency": "GBP",
                },
                "predictions": [{"customer_id": "C1", "predicted_90d_revenue": 1000.00}],
            }
        ),
        encoding="utf-8",
    )
    db2 = test_sessions()
    report = PipelineImporter(db2).import_from_files(metrics_path, predictions_path)
    assert report.status == "success"
    assert db2.scalar(select(CustomerMetric.segment).where(CustomerMetric.customer_id == "C1")) == "Champions"
    db2.close()
