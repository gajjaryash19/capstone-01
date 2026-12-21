# System Operations & Recovery Runbooks (`F-101`)

## 1. Stuck Upload Job Recovery
- **Symptoms**: An `upload_jobs` row stays in `queued` or `processing` with stale `heartbeat_at`.
- **Actions**:
  1. Check worker container health and logs (`docker compose logs worker --tail=100`).
  2. Users can click **Cancel** (`POST /api/v1/uploads/{job_id}/cancel`) and **Retry** (`POST /api/v1/uploads/{job_id}/retry`) from `/app/upload`.
  3. Operators can inspect stale jobs in PostgreSQL:
     ```sql
     SELECT job_id, owner_id, status, stage, worker_id, heartbeat_at
     FROM upload_jobs
     WHERE status IN ('queued', 'processing')
     ORDER BY created_at DESC;
     ```

## 2. Database Migration & Rollback
- Verify schema, RLS policies, and row counts:
  ```bash
  python -m backend.app.cli.verify_supabase
  ```
- Apply pending migrations:
  ```bash
  python -m alembic upgrade head
  ```
- Roll back one revision safely (in staging/maintenance window):
  ```bash
  python -m alembic downgrade -1
  ```

## 3. Rate Limit (`429`) or CORS (`403`) Troubleshooting
- Tune upload burst limits via `UPLOAD_RATE_LIMIT_MAX_REQUESTS`, `UPLOAD_RATE_LIMIT_WINDOW_SECONDS`, and `UPLOAD_MAX_CONCURRENT_JOBS`.
- In production (`ENVIRONMENT=production`), verify `CORS_ORIGINS` lists exact `https://` frontend origins with no trailing slash or wildcard.

## 4. Incident Tracing via `X-Request-ID`
- Every API response and error JSON includes `X-Request-ID` / `error.requestId`.
- Filter backend logs by `req=<request_id>` to trace the exact request lifecycle.

## Retention and deletion

Upload admission serializes each owner with a PostgreSQL transaction advisory lock and counts current and recent jobs. The additional in-memory guard and preview throttle are per process. Deleting jobs removes their database history from the window. Use a shared ingress limit if preview traffic needs a cluster-wide cap.

Weekly and monthly jobs reuse the last successful CSV. They do not fetch fresh orders. Successful publication clears earlier completed payload copies for that owner and dataset in the same transaction. The current source remains available for scheduling. Failed and cancelled jobs keep their source for retry. There is no automatic expiry. Agree a retention period and communicate retry expiry before adding a purge.

Workspace deletion removes owned rows including job payloads and audit history and attempts artifact cleanup after commit. Verify the artifact store separately. It leaves Supabase Auth, backups and invitations owned by others outside its scope. For full erasure verify the request, use the approved Supabase administrator process for identity removal and session revocation, reconcile outstanding invitations and document backup expiry. Never place administrator credentials in the browser.
