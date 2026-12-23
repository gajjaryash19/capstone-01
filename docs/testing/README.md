# Backend Testing and Database Verification

> **Testing & QA docs (`docs/testing/`):**
> - [README.md](README.md) — Backend, migration, and frontend test commands *(this file)*
> - [FINAL_VALIDATION.md](FINAL_VALIDATION.md) — Release validation checkpoint, coverage & API inventory
> - [ROADMAP_AUDIT.md](ROADMAP_AUDIT.md) — Feature-by-feature roadmap audit (`F-14`–`F-112`)
> - [SHOP_OWNER_SESSIONS.md](SHOP_OWNER_SESSIONS.md) — Shop owner usability testing protocol
> - [← Documentation Home](../README.md)

## Frontend Vitest verification

Run the complete frontend unit and component suite from the repository root:

```powershell
npm test
```

Run from the repository root with coverage if desired (`npm --prefix frontend/web test` or `npx --prefix frontend/web vitest run --coverage`).

Run commands from the repository root unless specified otherwise.

Run `npx vitest run --coverage --coverage.thresholds.lines=70` in `frontend/web/` for the CI line gate.

## Install backend dependencies

```powershell
python -m pip install -r backend\requirements-dev.txt -r ml\requirements.txt
```

The development requirements include `backend\requirements.txt` plus `pytest` and `httpx2` for
Starlette's test client. If the test client reports a dependency deprecation warning,
verify the active environment matches these requirements (`python -m pip check`) before
changing project dependencies.

## Run the backend CI checks

Use Python 3.14 and a disposable PostgreSQL database. CI runs PostgreSQL 16.
Set both database variables to the same disposable instance before starting.
The migration contract test requires an explicit `TEST_DATABASE_URL`.

```powershell
$env:DATABASE_URL = "postgresql://USER:PASSWORD@localhost:5432/clv_test"
$env:TEST_DATABASE_URL = $env:DATABASE_URL
python -m pip check
python scripts/check_secrets.py
python scripts/check_openapi.py
python -m alembic upgrade head
python -m pytest --cov=backend --cov=clv_core --cov-report=term-missing --cov-fail-under=80
```

`pytest.ini` discovers `backend/tests` and `ml/tests` and enables branch coverage.
The CI command measures both the backend and the shared CLV code against a combined
80% threshold. For a local run with backend-only coverage, use `python -m pytest -q`.
Database contract tests create temporary schemas and drop them during teardown.
The pipeline tests include a synthetic workbook and verify the exported forecast dates
and numeric precision.

Start the API with `python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000`
using the same disposable database. Once `/health` responds, run these checks from a
second terminal and stop the server afterward.

```powershell
python scripts/deploy_smoke.py --base-url http://127.0.0.1:8000
python scripts/load_smoke.py --base-url http://127.0.0.1:8000 --requests 50 --concurrency 10 --p95-budget-ms 500
```

## Verify migrations on PostgreSQL

Point `DATABASE_URL` at a disposable, empty PostgreSQL database before running migrations:

```powershell
$env:DATABASE_URL = "postgresql+psycopg2://USER:PASSWORD@HOST:5432/DATABASE"
python -m alembic upgrade head
python -m alembic current
```

To verify rollback, use only a disposable database; `downgrade base` removes the migrated
application schema:

```powershell
python -m alembic downgrade base
```

The PostgreSQL migrations should leave `customers.status` nullable without a server default
and `evaluation_metrics.is_baseline` with a portable `false` default.

## Validate and import pipeline artifacts

```powershell
python -m backend.app.cli.import_pipeline --dry-run
```

The dry run parses and validates the real JSON exports, performs database-level checks in a
transaction, and rolls it back. Omit `--dry-run` only when you intend to persist the batch.

The database diagnostic can apply migrations and seed an empty database from
`ml\data\exports`:

```powershell
python -m backend.app.cli.verify_supabase --migrate --seed
```

Use that command only with the intended database. It returns a non-zero process status when
connection, migrations, required tables, or seeding fail.
