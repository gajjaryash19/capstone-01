# Member 3 Backend Handoff

This handoff describes the backend implementation in this repository. It supersedes the
earlier draft that claimed endpoints, deployment integrations, and test results not present
in the checked-in code.

## Delivered

- SQLAlchemy persistence for customers, customer metric snapshots, model runs, predictions,
  and evaluation metrics.
- Alembic migrations in `backend/migrations/versions/`, configured by the root
  `alembic.ini`.
- Read-only FastAPI routes for service health, system metadata, customer summary/list/detail,
  dashboard summary, and model evaluation. Root and `/api/v1` paths are mounted.
- Atomic batch import of M2 JSON exports, including finite signed GBP values, policy
  provenance, duplicate checks, and a non-committing `--dry-run`.
- Safe validation and server error responses.
- Integration coverage in `tests/test_backend_contract.py` and API smoke tests in
  `tests/test_api.py`.

## Setup and operations

See [README.md](README.md) for environment setup, migration, server, and test commands.
The importer reads `data-pipeline/exports/customers_metrics.json`,
`predictions_90d.json`, and optionally `model_evaluation.json` by default.

Run `python -m backend.app.cli.import_pipeline --dry-run` before a real import. The backend
requires `DATABASE_URL` to point to PostgreSQL; it has no SQLite fallback. Tests use an
isolated in-memory SQLite database.

## Scope and limitations

The forecast is signed net revenue over a fixed 90-day horizon, in GBP. It is not lifetime
profit, and does not establish campaign impact. The backend does not currently implement
segment browsing, prediction browsing, insights/recommendations, authentication, or
transaction uploads. Summary trends and unsupported customer classifications are not
fabricated; absent evidence is represented as null or an empty collection.

Use the live OpenAPI document at `/docs` as the route/schema reference. The older proposed
frontend contract in `docs/API_CONTRACT.md` is retained for historical context, not as the
implemented contract.
