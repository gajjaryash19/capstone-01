# Backend

FastAPI analytics API backed by SQLAlchemy, Alembic, and PostgreSQL (`DATABASE_URL` is required; there is no SQLite fallback). It serves customer lifetime value analytics imported from `data-pipeline/exports` as well as dynamic CSV dataset uploads trained in-process.

## Architecture

```text
backend/app/
├── api/
│   ├── router.py              # Aggregates all API route modules
│   └── routes/                # Thin FastAPI endpoint handlers
├── cli/                       # import_pipeline, score_segments, seed, verify_supabase
├── core/                      # Pydantic Settings, logging setup, exception handlers
├── db/
│   ├── models/                # SQLAlchemy ORM models (workspaces, datasets, validation_reports, customers, metrics, runs, predictions, eval, upload_jobs)
│   ├── queries.py             # Shared latest-run and latest-snapshot query builders
│   └── session.py             # Engine, SessionLocal, get_db dependency
├── ml/
│   └── clv_trainer.py         # Wrapper around shared clv_core RFM snapshots, naive baselines, and RandomForestRegressor trainer
├── schemas/                   # Pydantic request/response contracts
└── services/                  # Business logic (customer, summary, evaluation, csv_upload, importer, segmentation, insights)
```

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

## CLI Utilities

- **Import offline pipeline exports** (`data-pipeline/exports` by default):

  ```powershell
  python -m backend.app.cli.import_pipeline --dry-run
  python -m backend.app.cli.import_pipeline
  ```

- **Score RFM segments & churn risk** on persisted customer metric snapshots:

  ```powershell
  python -m backend.app.cli.score_segments --dry-run
  python -m backend.app.cli.score_segments
  ```

- **Migrate and seed in one step**:

  ```powershell
  python -m backend.app.cli.seed
  ```

- **Diagnose PostgreSQL / Supabase connectivity**:

  ```powershell
  python -m backend.app.cli.verify_supabase
  ```

## Routes

The API is mounted at both the root and `/api/v1`:

| Route | Purpose |
|---|---|
| `GET /health` | Service and optional database health |
| `GET /api/v1/system` | Service metadata |
| `GET /api/v1/summary` | Portfolio KPIs, segment breakdown, insights, and model provenance |
| `GET /api/v1/customers` | Paginated, searchable, filterable customer analytics |
| `GET /api/v1/customers/{customer_id}` | Customer detail, RFM metrics, and 90-day prediction |
| `GET /api/v1/model/evaluation` | Stored split metrics and measured MAE/RMSE baseline comparisons |
| `GET /api/v1/datasets` | List workspace datasets (`Demo` + user uploads) and active dataset ID |
| `PATCH /api/v1/datasets/{dataset_id}` | Update editable dataset name, currency, or forecast horizon |
| `DELETE /api/v1/datasets/{dataset_id}` | Permanently delete a user-owned dataset and scoped rows |
| `GET /api/v1/actions` | Prioritized follow-up queues (`Best going quiet`, `Likely to buy soon`, `Sleeping`) |
| `POST /api/v1/uploads/preview` | Inspect CSV headers, date/decimal formatting, sample rows, and pre-flight validation |
| `POST /api/v1/uploads/analyze` | Queue CSV cleaning, RandomForest CLV training, RFM scoring, and DB persistence |
| `GET /api/v1/uploads` | List recent CSV upload jobs |
| `GET /api/v1/uploads/{job_id}` | Poll status and summary metrics for an upload job |

Interactive OpenAPI documentation is available at `/docs`.

## Tests

From the repository root:

```powershell
python -m pytest -v
```

See [docs/testing/README.md](../docs/testing/README.md) for PostgreSQL migration, dry-run, and diagnostic CLI verification steps. Automated tests require PostgreSQL (`TEST_DATABASE_URL` or `DATABASE_URL`) and run database-backed contract tests inside isolated temporary schemas.
