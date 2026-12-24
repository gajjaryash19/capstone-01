"""Exercise workspace deletion, rollback and artifact durability in temporary storage."""
from datetime import date
from hashlib import sha256

import joblib
import pytest
from sqlalchemy import select, text

from backend.app.core.cache import summary_cache
from backend.app.db.models import AuditLog, Dataset, ModelRun, UploadJob
from backend.app.db.queries import ensure_workspace_and_dataset
from backend.app.db.rls import set_rls_owner
from backend.app.services import model_artifact_service as storage
from backend.app.services.dataset_service import delete_user_dataset, delete_user_workspace
from backend.tests.test_backend_contract import backend_db

OWNER = "test-contract-user"


def test_bundle_roundtrip_and_failed_replacement(tmp_path, monkeypatch):
    args = dict(owner_id="shop", model_run_id="run", fitted_model={"slope": 3},
                metadata={"seed": 42}, artifacts_root=tmp_path)
    result = storage.save_model_artifact(**args)
    path = tmp_path / "shop" / "run.joblib"
    original = path.read_bytes()
    assert result["artifact_hash"] == sha256(original).hexdigest()
    assert result["artifact_size_bytes"] == len(original)
    assert joblib.load(path)["metadata"] == {"seed": 42}

    def interrupted(bundle, target, **kwargs):
        from pathlib import Path
        Path(target).write_bytes(b"incomplete")
        raise OSError("disk full")

    monkeypatch.setattr(joblib, "dump", interrupted)
    with pytest.raises(OSError, match="disk full"):
        storage.save_model_artifact(**args)
    assert path.read_bytes() == original
    assert list(path.parent.iterdir()) == [path]


def seed(db, tmp_path, owner):
    ensure_workspace_and_dataset(db, owner_id=owner, dataset_id="data", name="shop")
    path = tmp_path / owner
    path.write_bytes(b"test")
    db.add(ModelRun(owner_id=owner, dataset_id="data", model_run_id="run", model_name="rf",
                    version="1", cutoff_date=date(2024, 1, 1), artifact_path=str(path)))
    db.add(UploadJob(owner_id=owner, job_id=owner, dataset_id="data", filename="x.csv",
                     currency="GBP", horizon_days=90, status="queued"))
    db.commit()
    return path


@pytest.mark.integration
@pytest.mark.parametrize("workspace", [False, True])
def test_rollback_retains_bundle_and_no_success_audit(backend_db, tmp_path, monkeypatch, workspace):
    _, sessions = backend_db
    with sessions() as db:
        path = seed(db, tmp_path, OWNER)

        def fail():
            db.flush()
            raise RuntimeError("commit failed")

        monkeypatch.setattr(db, "commit", fail)
        with pytest.raises(RuntimeError, match="commit failed"):
            if workspace:
                delete_user_workspace(db, user_id=OWNER)
            else:
                delete_user_dataset(db, user_id=OWNER, dataset_id="data")
        db.rollback()
        assert db.get(Dataset, (OWNER, "data"))
        assert not db.scalar(select(AuditLog))
        assert path.is_file()


@pytest.mark.integration
def test_workspace_delete_is_scoped_repeatable_and_invalidates_cache(
    backend_db, tmp_path, monkeypatch
):
    client, sessions = backend_db
    monkeypatch.setattr(storage.settings, "model_artifacts_dir", str(tmp_path))
    try:
        with sessions() as db:
            for owner in (OWNER, "other"):
                seed(db, tmp_path, owner)
                summary_cache.set((owner, "data"), owner, ttl_seconds=60)
        for count in (1, 0):
            response = client.delete("/api/v1/workspace")
            assert response.status_code == 200
            assert response.json()["datasetsDeleted"] == count
        with sessions() as db:
            assert db.get(UploadJob, OWNER) is None
            assert db.get(UploadJob, "other")
            assert db.get(ModelRun, ("other", "run"))
        assert not (tmp_path / OWNER).exists() and (tmp_path / "other").exists()
        assert summary_cache.get((OWNER, "data"), ttl_seconds=60) is None
        assert summary_cache.get(("other", "data"), ttl_seconds=60) == "other"
    finally:
        summary_cache.invalidate_prefix((OWNER,))
        summary_cache.invalidate_prefix(("other",))


@pytest.mark.integration
def test_tenant_context_survives_commit_without_leaking_to_pool(backend_db):
    _, sessions = backend_db
    query = text("SELECT current_setting('app.current_owner_id',true), "
                 "current_setting('app.current_user_email',true)")
    with sessions() as db:
        set_rls_owner(db, "shop", verified_email="Team@Example.org")
        db.commit()
        assert db.execute(query).one() == ("shop", "team@example.org")
        db.rollback()
        assert db.execute(query).one() == ("shop", "team@example.org")
    with sessions() as other:
        assert not any(other.execute(query).one())
