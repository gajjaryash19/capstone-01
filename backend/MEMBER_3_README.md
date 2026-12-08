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
and test suite require `DATABASE_URL` (or `TEST_DATABASE_URL` for tests) to point to
PostgreSQL; there is no SQLite fallback.

For the standalone M3 handoff ZIP, the three JSON import artifacts are included under
`data-pipeline/exports/`; no workbook or credentials are included. Run
`python -m pytest tests -q`, then provision an empty disposable PostgreSQL database,
configure `DATABASE_URL`, apply `python -m alembic upgrade head`, and run the importer
with `--dry-run` before any committed import. The checkout has no PostgreSQL client or
configured disposable PostgreSQL database, so PostgreSQL-specific migration validation
remains a manual step.

## Scope and limitations

The forecast is signed net revenue over a fixed 90-day horizon, in GBP. It is not lifetime
profit, and does not establish campaign impact. The backend does not currently implement
segment browsing, prediction browsing, insights/recommendations, authentication, or
transaction uploads. Summary trends and unsupported customer classifications are not
fabricated; absent evidence is represented as null or an empty collection.

Use the live OpenAPI document at `/docs` as the route/schema reference. The older proposed
frontend contract in `docs/API_CONTRACT.md` is retained for historical context, not as the
implemented contract.

## Manual remaining work

- Obtain M1/M2/M3 approval for the proposed cleaning and prediction policy before treating
  the included measured exports as official or production data.
- Connect frontend views to the implemented response schemas only where the product owners
  want live data. Existing UI pages can continue using their deterministic demo dataset;
  the backend does not supply segmentation, prediction-directory, or insights endpoints.
- Validate migrations and an importer dry-run on a disposable PostgreSQL database when one
  is provisioned. Do not point setup commands at production data.
