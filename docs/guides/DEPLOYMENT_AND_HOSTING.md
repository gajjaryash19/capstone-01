# Hosting, Staging/Production Environments & Backup Strategy

## 1. Selected Hosting Topology (`F-89`)
- **Frontend SPA**: Static build (`frontend/web/Dockerfile` / Netlify or Cloudflare Pages) served exclusively over HTTPS.
- **API Server**: Containerized FastAPI (`backend/Dockerfile`) deployed on Render / Fly.io / Railway with HTTPS termination at edge proxy (`--proxy-headers --forwarded-allow-ips *`).
- **Background Worker**: Dedicated worker container running `python -m backend.app.worker` (`USE_EXTERNAL_WORKER=true` on the API container) sharing the PostgreSQL database and artifact volume (`MODEL_ARTIFACTS_DIR`).
- **Database & Auth**: Managed Supabase PostgreSQL + Supabase Auth (JWKS `ES256`/`RS256` JWT verification + database Row-Level Security policies enabled via Alembic migration `0007_rls_audit_and_mappings` and `0008_worker_models_and_ml_upgrades`).

## 2. Environment Separation (`F-88`, `F-90`, `F-91`)
- Use `.env.staging.example` and `.env.production.example` as reference templates.
- Store `DATABASE_URL`, `SENTRY_DSN`, and `SUPABASE_JWT_SECRET` (if HS256 fallback is enabled) solely in hosting environment secret stores — never commit `.env` files.
- Production mode (`ENVIRONMENT=production`) automatically:
  - Rejects wildcard (`*`), HTTP, and `localhost` origins in `CORS_ORIGINS` (unless `ALLOW_LOCAL_CORS=true` for local Docker smoke runs).
  - Disables `/docs`, `/redoc`, and `/openapi.json` (`ENABLE_API_DOCS=false`).
- Enforce TLS/HTTPS on all Supabase Postgres connections (`sslmode=require`, automatically appended for `supabase.co` and `pooler.supabase.com`).

## 3. Error Monitoring & Post-Deploy Verification (`F-87`, `F-92`, `F-93`)
- Configure `SENTRY_DSN` in staging/production (`backend/app/core/observability.py` initializes Sentry when installed and configured, with `send_default_pii=False`).
- Every HTTP request carries `X-Request-ID` in response headers, structured logs, and error JSON responses.
- Run the post-deploy smoke test immediately after each deploy:
  ```bash
  python scripts/deploy_smoke.py --base-url https://api.vyora.example --expect-docs-disabled
  ```

## 4. Daily Backups & Restore Verification (`F-94`)
- Enable daily automated PostgreSQL backups in Supabase (or `pg_dump` cron to encrypted object storage):
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --file="vyora_backup_$(date +%F).dump"
  ```
- **Practice Restore Drill** (monthly into a disposable test database):
  ```bash
  createdb vyora_restore_test
  pg_restore --dbname="postgresql://postgres:postgres@localhost:5432/vyora_restore_test" vyora_backup_YYYY-MM-DD.dump
  DATABASE_URL="postgresql://postgres:postgres@localhost:5432/vyora_restore_test" python -m backend.app.cli.verify_supabase
  ```
