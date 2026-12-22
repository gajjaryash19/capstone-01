"""Run inside the API container against an isolated test stack with a disposable JWT key."""

import hashlib
import json
import sys
import time
from datetime import date, timedelta
from pathlib import Path
from urllib.request import Request, urlopen

import jwt
from sqlalchemy import select

from backend.app.core.config import settings
from backend.app.db.models import ModelRun, UploadJob
from backend.app.db.session import SessionLocal


def main(worker_host: str, dataset_name: str) -> None:
    assert settings.use_external_worker and settings.supabase_jwt_secret
    owner = "worker-smoke"
    token = jwt.encode(
        {"sub": owner, "aud": settings.supabase_jwt_audience, "role": "authenticated",
         "iss": settings.supabase_issuer, "exp": int(time.time()) + 300},
        settings.supabase_jwt_secret,
        algorithm="HS256",
    )
    rows = ["cid,dt,inv,amt"]
    for buyer in range(50):
        for step in range(16):
            day = date(2023, 1, 1) + timedelta(days=step * 40 + buyer % 7)
            rows.append(f"B{buyer},{day},I{buyer}-{step},{buyer + step + 1}")
    payload = {
        "filename": "worker.csv", "datasetName": dataset_name, "csvText": "\n".join(rows),
        "currency": "GBP", "horizonDays": 90,
        "mapping": {"customerId": "cid", "invoiceDate": "dt", "invoiceId": "inv",
                    "amountMode": "line_total", "amountColumn": "amt"},
    }
    base = "http://127.0.0.1:8000"
    request = Request(
        base + "/api/v1/uploads/analyze", data=json.dumps(payload).encode(),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "X-Request-ID": "compose-upload",
        },
    )
    with urlopen(request, timeout=10) as response:
        assert response.status == 202
        assert response.headers["X-Request-ID"] == "compose-upload"
        key = json.load(response)["jobId"]

    deadline = time.monotonic() + 180
    probes = 0
    while time.monotonic() < deadline:
        with SessionLocal() as db:
            job = db.get(UploadJob, key)
            assert job.status not in ("failed", "cancelled"), job.status
            if job.status == "processing":
                with urlopen(base + "/health", timeout=3) as response:
                    assert response.status == 200
                    probes += 1
            if job.status == "completed":
                assert job.worker_id.startswith(worker_host + "-"), job.worker_id
                assert probes, "No health response measured during processing"
                run = db.scalars(select(ModelRun).filter_by(owner_id=owner, dataset_id=key)).one()
                data = Path(run.artifact_path).read_bytes()
                assert len(data) == run.artifact_size_bytes > 0
                assert hashlib.sha256(data).hexdigest() == run.artifact_hash
                print(f"Worker artifact verified from API, {probes} health probes passed")
                return
        time.sleep(0.1)
    raise TimeoutError("Worker did not finish within three minutes")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "Worker smoke")
