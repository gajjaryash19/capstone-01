# Backend

FastAPI analytics API backed by SQLAlchemy and Alembic. `DATABASE_URL` is required and
must point to PostgreSQL for application operation. The API is read-only and
serves values imported from the offline data pipeline. It does not expose authentication,
file uploads, campaign execution, or direct database access to browsers.

## Setup

From the repository root:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env and set DATABASE_URL to a real PostgreSQL URL before continuing
python -m alembic upgrade head
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

The app has no SQLite fallback. The root `.env` is ignored by Git and must contain a valid
`DATABASE_URL`; the app does not create PostgreSQL databases, so provision the target
database first, then apply migrations.

## Pipeline import

Pipeline JSON files default to `data-pipeline/exports`. Validate and roll back the import
transaction with:

```powershell
python -m backend.app.cli.import_pipeline --dry-run
```

Remove `--dry-run` to commit. The importer validates the files and database writes in one
transaction; signed revenue/predictions are retained, and unavailable customer attributes
remain null. GBP amounts are rounded to cents before persistence, and import reconciliation
totals match the values stored in the database. Exact re-imports are idempotent; changing a
published model run, customer snapshot, prediction, or evaluation record fails and rolls
back. Publish changed outputs under a new model run ID.

## Routes

The API is mounted at both the root and `/api/v1`:

| Route | Purpose |
|---|---|
| `GET /health` | Service and optional database health |
| `GET /api/v1/system` | Service metadata |
| `GET /api/v1/summary` | Stored summary metrics and model provenance |
| `GET /api/v1/customers` | Paginated, searchable customer analytics |
| `GET /api/v1/customers/{customer_id}` | Customer detail |
| `GET /api/v1/model/evaluation` | Stored evaluation metrics and measured baseline comparisons |

Interactive OpenAPI documentation is available at `/docs`. Summary time-series, approved
customer tiers, and intervention insights are not inferred where supporting data or policy
is unavailable; those collections are empty and those values are null.
Evaluation comparisons report percentage improvement only for MAE and RMSE. Other test
metrics, including bias and zero-spend share, remain available as split metrics without an
ambiguous improvement score.

## Tests

From the repository root, run `python -m pytest -q`.
See [docs/testing/README.md](../docs/testing/README.md) for PostgreSQL migration, dry-run,
and diagnostic CLI verification steps. Automated tests also require PostgreSQL (`TEST_DATABASE_URL`
or `DATABASE_URL`) and run database-backed contract tests inside isolated temporary schemas.
