"""TDD security and PostgreSQL RLS tests for workspace team sharing (F-112)."""
from __future__ import annotations

import time
from datetime import date
from decimal import Decimal

import jwt
import pytest
from sqlalchemy import text

from backend.app.db.models import (
    AuditLog,
    Customer,
    CustomerMetric,
    Dataset,
    ModelRun,
    Prediction,
    Workspace,
    WorkspaceMember,
)
from backend.app.db.rls import apply_rls_policies, set_rls_owner
from backend.tests.test_auth_and_isolation import isolated_auth_db, jwks_server  # noqa: F401


def _sign_token(
    private_pem: bytes,
    issuer_base: str,
    *,
    sub: str,
    email: str | None = None,
    email_verified: bool | None = None,
    is_anonymous: bool = False,
    user_metadata: dict | None = None,
) -> str:
    now = int(time.time())
    payload: dict[str, object] = {
        "aud": "authenticated",
        "iss": f"{issuer_base}/auth/v1",
        "iat": now,
        "exp": now + 3600,
        "role": "authenticated",
        "sub": sub,
        "is_anonymous": is_anonymous,
    }
    if email is not None:
        payload["email"] = email
    if email_verified is not None:
        payload["email_verified"] = email_verified
    if user_metadata is not None:
        payload["user_metadata"] = user_metadata
    return jwt.encode(payload, private_pem, algorithm="ES256", headers={"kid": "test-es256-kid"})


def _seed_owner_dataset(test_sessions, *, owner_id: str, dataset_id: str) -> None:
    cutoff = date(2025, 11, 1)
    with test_sessions() as db:
        db.merge(Workspace(id=owner_id, owner_id=owner_id, name="Owner Store"))
        db.flush()
        db.add(
            Dataset(
                owner_id=owner_id,
                dataset_id=dataset_id,
                workspace_id=owner_id,
                name="Autumn Orders",
                currency="GBP",
                horizon_days=90,
                status="ready",
            )
        )
        db.add(
            Customer(
                owner_id=owner_id,
                dataset_id=dataset_id,
                customer_id="C-100",
                name="Ada Buyer",
                email="ada@example.test",
                country="United Kingdom",
            )
        )
        db.flush()
        db.add(
            CustomerMetric(
                owner_id=owner_id,
                dataset_id=dataset_id,
                customer_id="C-100",
                snapshot_date=cutoff,
                frequency=4,
                recency_days=12,
                monetary_value=Decimal("50.00"),
                historical_revenue=Decimal("200.00"),
                total_orders=4,
                segment="Champions",
                churn_risk="low",
                churn_probability=Decimal("0.1000"),
                p_active=Decimal("0.9000"),
            )
        )
        run_id = f"run_{dataset_id}"
        db.add(
            ModelRun(
                owner_id=owner_id,
                dataset_id=dataset_id,
                model_run_id=run_id,
                model_name="RandomForestRegressor",
                version="user-csv-v2",
                cutoff_date=cutoff,
                horizon_days=90,
                currency="GBP",
                training_cohort_size=1,
                status="completed",
            )
        )
        db.flush()
        db.add(
            Prediction(
                owner_id=owner_id,
                dataset_id=dataset_id,
                customer_id="C-100",
                model_run_id=run_id,
                predicted_90d_revenue=Decimal("120.00"),
            )
        )
        db.commit()


def test_unverified_and_anonymous_emails_never_gain_shared_workspace_access(isolated_auth_db):
    client, test_sessions, base_url, private_pem = isolated_auth_db
    owner_id = "owner-share-1"
    ds_id = "ds-shared-1"
    _seed_owner_dataset(test_sessions, owner_id=owner_id, dataset_id=ds_id)

    owner_headers = {
        "Authorization": f"Bearer {_sign_token(private_pem, base_url, sub=owner_id, email='owner@shop.example', email_verified=True)}"
    }
    invite = client.post(
        "/api/v1/workspace/members",
        headers=owner_headers,
        json={"email": "partner@shop.example", "role": "editor"},
    )
    assert invite.status_code == 201

    spoof_cases = [
        {"sub": "spoof-1", "email": "partner@shop.example"},  # email_verified omitted
        {"sub": "spoof-2", "email": "partner@shop.example", "email_verified": False},
        {"sub": "spoof-3", "email": "partner@shop.example", "email_verified": True, "is_anonymous": True},
        {
            "sub": "spoof-4",
            "email": "partner@shop.example",
            "user_metadata": {"email_verified": True},  # user-editable metadata must never be trusted
        },
    ]
    for claims in spoof_cases:
        headers = {"Authorization": f"Bearer {_sign_token(private_pem, base_url, **claims)}"}
        listed = client.get("/api/v1/datasets", headers=headers).json()["datasets"]
        assert all(item["datasetId"] != ds_id for item in listed), claims
        assert client.get(f"/api/v1/summary?datasetId={ds_id}", headers=headers).status_code == 404
        assert (
            client.patch(
                f"/api/v1/datasets/{ds_id}",
                headers=headers,
                json={"name": "Hijacked"},
            ).status_code
            == 404
        )


def test_verified_viewer_editor_roles_and_revocation(isolated_auth_db):
    client, test_sessions, base_url, private_pem = isolated_auth_db
    owner_id = "owner-share-2"
    ds_id = "ds-shared-2"
    _seed_owner_dataset(test_sessions, owner_id=owner_id, dataset_id=ds_id)

    owner_headers = {
        "Authorization": f"Bearer {_sign_token(private_pem, base_url, sub=owner_id, email='owner@shop.example', email_verified=True)}"
    }
    viewer_headers = {
        "Authorization": f"Bearer {_sign_token(private_pem, base_url, sub='viewer-1', email='Viewer@Shop.Example', email_verified=True)}"
    }
    editor_headers = {
        "Authorization": f"Bearer {_sign_token(private_pem, base_url, sub='editor-1', email='editor@shop.example', email_verified=True)}"
    }

    viewer_invite = client.post(
        "/api/v1/workspace/members",
        headers=owner_headers,
        json={"email": "viewer@shop.example", "role": "viewer"},
    )
    assert viewer_invite.status_code == 201
    viewer_member_id = viewer_invite.json()["id"]

    editor_invite = client.post(
        "/api/v1/workspace/members",
        headers=owner_headers,
        json={"email": "editor@shop.example", "role": "editor"},
    )
    assert editor_invite.status_code == 201

    # Viewer gets read-only access across all analytics endpoints
    viewer_ds = client.get("/api/v1/datasets", headers=viewer_headers).json()["datasets"]
    shared_viewer_item = next(d for d in viewer_ds if d["datasetId"] == ds_id)
    assert shared_viewer_item["ownerId"] == owner_id
    assert shared_viewer_item["isEditable"] is False

    assert client.get(f"/api/v1/summary?datasetId={ds_id}", headers=viewer_headers).status_code == 200
    assert client.get(f"/api/v1/customers?datasetId={ds_id}", headers=viewer_headers).status_code == 200
    assert client.get(f"/api/v1/customers/C-100?datasetId={ds_id}", headers=viewer_headers).status_code == 200
    assert client.get(f"/api/v1/model/evaluation?datasetId={ds_id}", headers=viewer_headers).status_code == 200
    assert client.get(f"/api/v1/model/runs?datasetId={ds_id}", headers=viewer_headers).status_code == 200
    assert client.get(f"/api/v1/actions?datasetId={ds_id}", headers=viewer_headers).status_code == 200
    for headers, expected in ((owner_headers, "ada@example.test"), (viewer_headers, None), (editor_headers, None)):
        response = client.get(f"/api/v1/actions?datasetId={ds_id}", headers=headers)
        assert response.status_code == 200
        assert response.json()["likelyToBuySoon"][0]["email"] == expected
    export_resp = client.get(f"/api/v1/datasets/{ds_id}/export/customers.csv", headers=viewer_headers)
    assert export_resp.status_code == 200
    assert "C-100" in export_resp.text

    # Viewer cannot edit or delete owner dataset, or view owner members/audit logs
    assert (
        client.patch(f"/api/v1/datasets/{ds_id}", headers=viewer_headers, json={"name": "Nope"}).status_code
        == 403
    )
    assert client.delete(f"/api/v1/datasets/{ds_id}", headers=viewer_headers).status_code == 403
    assert client.get("/api/v1/workspace/members", headers=viewer_headers).json()["members"] == []
    assert client.get("/api/v1/audit-logs", headers=viewer_headers).json()["events"] == []

    # Editor can read AND update dataset settings (but cannot delete dataset or manage members)
    editor_ds = client.get("/api/v1/datasets", headers=editor_headers).json()["datasets"]
    shared_editor_item = next(d for d in editor_ds if d["datasetId"] == ds_id)
    assert shared_editor_item["isEditable"] is True

    patch_resp = client.patch(
        f"/api/v1/datasets/{ds_id}",
        headers=editor_headers,
        json={"name": "Shared Autumn Orders", "currency": "USD"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["name"] == "Shared Autumn Orders"
    assert patch_resp.json()["currency"] == "USD"
    assert patch_resp.json()["ownerId"] == owner_id

    # Owner still sees the updated dataset and audit entry with updatedBy
    owner_summary = client.get(f"/api/v1/summary?datasetId={ds_id}", headers=owner_headers).json()
    assert owner_summary["currency"] == "USD"
    assert client.delete(f"/api/v1/datasets/{ds_id}", headers=editor_headers).status_code == 403

    with test_sessions() as db:
        update_log = (
            db.query(AuditLog)
            .filter(AuditLog.owner_id == owner_id, AuditLog.action == "dataset.updated")
            .first()
        )
        assert update_log is not None
        assert "editor-1" in (update_log.details_json or "")

    # Revoking viewer immediately cuts off access
    assert client.delete(f"/api/v1/workspace/members/{viewer_member_id}", headers=owner_headers).status_code == 204
    assert client.get(f"/api/v1/summary?datasetId={ds_id}", headers=viewer_headers).status_code == 404
    remaining = client.get("/api/v1/datasets", headers=viewer_headers).json()["datasets"]
    assert all(d["datasetId"] != ds_id for d in remaining)


def test_postgres_rls_enforces_shared_workspace_roles(isolated_auth_db):
    _, test_sessions, _, _ = isolated_auth_db
    owner_id = "owner-rls-share"
    ds_id = "ds-rls-share"
    _seed_owner_dataset(test_sessions, owner_id=owner_id, dataset_id=ds_id)

    db = test_sessions()
    try:
        conn = db.connection()
        apply_rls_policies(conn)
        conn.execute(
            text(
                "INSERT INTO workspaces (id, owner_id, name) VALUES "
                "('system', 'system', 'Demo'), ('stranger-1', 'stranger-1', 'Stranger')"
            )
        )
        conn.execute(
            text(
                "INSERT INTO workspace_members (id, owner_id, workspace_id, member_email, role, status) VALUES "
                "('wm-v', :owner, :owner, 'viewer@shop.example', 'viewer', 'invited'), "
                "('wm-e', :owner, :owner, 'editor@shop.example', 'editor', 'invited')"
            ),
            {"owner": owner_id},
        )
        conn.execute(
            text(
                "INSERT INTO upload_jobs (job_id, owner_id, filename, status, stage, currency, horizon_days) "
                "VALUES ('job-owner-private', :owner, 'secret.csv', 'completed', 'completed', 'GBP', 90)"
            ),
            {"owner": owner_id},
        )
        db.commit()

        role_name = f"vyora_rls_share_{date.today().strftime('%Y%m%d')}"
        conn = db.connection()
        conn.execute(
            text(
                f"""
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{role_name}') THEN
                        CREATE ROLE "{role_name}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
                    END IF;
                END
                $$;
                """
            )
        )
        schema_name = conn.execute(text("SELECT current_schema()")).scalar_one()
        conn.execute(text(f'GRANT USAGE ON SCHEMA "{schema_name}" TO "{role_name}"'))
        conn.execute(
            text(f'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA "{schema_name}" TO "{role_name}"')
        )
        conn.execute(text(f'GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA "{schema_name}" TO "{role_name}"'))
        conn.execute(text(f'SET LOCAL ROLE "{role_name}"'))

        # 1. Viewer: SELECT shared datasets and only own membership row; blocked from private tables / UPDATE / DELETE
        set_rls_owner(db, "viewer-1", verified_email="viewer@shop.example")
        assert conn.execute(text("SELECT dataset_id FROM datasets ORDER BY dataset_id")).scalars().all() == [ds_id]
        assert conn.execute(text("SELECT job_id FROM upload_jobs")).scalars().all() == []
        assert conn.execute(text("SELECT id FROM workspace_members")).scalars().all() == ["wm-v"]
        upd_viewer = conn.execute(
            text("UPDATE datasets SET name = 'Blocked' WHERE dataset_id = :ds"), {"ds": ds_id}
        )
        assert upd_viewer.rowcount == 0
        del_viewer = conn.execute(
            text("DELETE FROM datasets WHERE dataset_id = :ds"), {"ds": ds_id}
        )
        assert del_viewer.rowcount == 0

        # 2. Editor: SELECT + UPDATE shared dataset + INSERT audit log under owner, still blocked from DELETE/private
        set_rls_owner(db, "editor-1", verified_email="editor@shop.example")
        assert conn.execute(text("SELECT dataset_id FROM datasets")).scalars().all() == [ds_id]
        upd_editor = conn.execute(
            text("UPDATE datasets SET name = 'Edited By Team' WHERE dataset_id = :ds"), {"ds": ds_id}
        )
        assert upd_editor.rowcount == 1
        assert conn.execute(text("SELECT job_id FROM upload_jobs")).scalars().all() == []
        del_editor = conn.execute(
            text("DELETE FROM datasets WHERE dataset_id = :ds"), {"ds": ds_id}
        )
        assert del_editor.rowcount == 0
        conn.execute(
            text(
                "INSERT INTO audit_logs (id, owner_id, action, resource_type, resource_id, resource_name) "
                "VALUES ('al-ed-1', :owner, 'dataset.updated', 'dataset', :ds, 'Edited By Team')"
            ),
            {"owner": owner_id, "ds": ds_id},
        )

        # 3. Connection reuse clearing verified_email prevents leakage to stranger
        set_rls_owner(db, "stranger-1", verified_email=None)
        assert conn.execute(text("SELECT dataset_id FROM datasets")).scalars().all() == []
        assert conn.execute(text("SELECT owner_id FROM workspaces ORDER BY owner_id")).scalars().all() == [
            "stranger-1",
            "system",
        ]
    finally:
        db.rollback()
        db.close()


def test_owner_switch_currency_and_delete_one_dataset(isolated_auth_db):
    client, sessions, url, key = isolated_auth_db
    owner = "dataset-switch-owner"
    headers = {"Authorization": f"Bearer {_sign_token(key, url, sub=owner)}"}
    for dataset_id in ("spring", "autumn"):
        _seed_owner_dataset(sessions, owner_id=owner, dataset_id=dataset_id)

    def summary(dataset_id):
        return client.get("/api/v1/summary", params={"datasetId": dataset_id}, headers=headers)

    assert summary("spring").json()["currency"] == "GBP"
    assert client.patch("/api/v1/datasets/spring", headers=headers, json={"currency": "EUR"}).is_success
    assert summary("autumn").json()["currency"] == "GBP"
    assert summary("spring").json()["currency"] == "EUR"
    assert client.delete("/api/v1/datasets/spring", headers=headers).is_success
    assert summary("spring").status_code == 404
    assert summary("autumn").json()["currency"] == "GBP"
    datasets = client.get("/api/v1/datasets", headers=headers).json()["datasets"]
    assert {row["datasetId"] for row in datasets if row["ownerId"] == owner} == {"autumn"}
