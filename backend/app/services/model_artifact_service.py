"""Persist and verify serialized ML model artifacts with SHA-256 provenance."""
from __future__ import annotations

import hashlib
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any, Dict, Optional

import joblib

from backend.app.core.config import settings


def compute_text_sha256(content: str) -> str:
    """Return hex SHA-256 digest of uploaded CSV payload."""
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


def save_model_artifact(
    *,
    owner_id: str,
    model_run_id: str,
    fitted_model: Any,
    metadata: Dict[str, Any],
    artifacts_root: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    """Persist a trained model bundle to disk via compressed joblib and return provenance."""
    if fitted_model is None:
        return None
    root = Path(artifacts_root or settings.model_artifacts_dir)
    safe_owner = "".join(ch for ch in owner_id if ch.isalnum() or ch in {"-", "_"}) or "owner"
    safe_run = "".join(ch for ch in model_run_id if ch.isalnum() or ch in {"-", "_"}) or "run"
    target_dir = root / safe_owner
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / f"{safe_run}.joblib"

    bundle = {
        "model_run_id": model_run_id,
        "model": fitted_model,
        "metadata": metadata,
    }
    # Stage on the same filesystem so a failed write preserves the previous model.
    with NamedTemporaryFile(dir=target_dir, delete=False) as temp:
        staged = Path(temp.name)
    try:
        joblib.dump(bundle, staged, compress=3)
        size_bytes = staged.stat().st_size
        with staged.open("rb") as fh:
            digest = hashlib.file_digest(fh, "sha256").hexdigest()
        staged.replace(target_path)
    finally:
        staged.unlink(missing_ok=True)
    return {
        "artifact_path": str(target_path.as_posix()),
        "artifact_hash": digest,
        "artifact_size_bytes": size_bytes,
    }


def delete_model_artifact(
    artifact_path: Optional[str],
    artifacts_root: Optional[Path] = None,
) -> None:
    """Best-effort removal of a persisted model file inside the configured artifacts root."""
    if not artifact_path:
        return
    try:
        root = Path(artifacts_root or settings.model_artifacts_dir).resolve()
        path = Path(artifact_path).resolve()
        if not path.is_relative_to(root):
            return
        if path.is_file():
            path.unlink()
    except OSError:
        pass
