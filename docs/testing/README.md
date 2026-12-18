# Backend Testing and Database Verification

## Frontend Vitest verification

Run the complete frontend unit and component suite from the repository root:

```powershell
npm test
```

Run from the repository root with coverage if desired (`npm --prefix frontend test` or `npx --prefix frontend vitest run --coverage`).

Run commands from the repository root unless specified otherwise.

## Install backend dependencies

```powershell
python -m pip install -r backend\requirements-dev.txt -r data-pipeline\requirements.txt
```

The development requirements include `backend\requirements.txt` plus `pytest` and `httpx2` for
Starlette's test client. If the test client reports a dependency deprecation warning,
verify the active environment matches these requirements (`python -m pip check`) before
changing project dependencies.

## Run tests

```powershell
python -m pytest -q
```

The suite covers API behavior, database-backed contracts, signed monetary values, and
non-committing pipeline dry runs. Tests require a PostgreSQL database configured via
`TEST_DATABASE_URL` or `DATABASE_URL`; contract tests run inside isolated temporary schemas
and drop those schemas on teardown so they do not modify existing development tables.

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
`data-pipeline\exports`:

```powershell
python -m backend.app.cli.verify_supabase --migrate --seed
```

Use that command only with the intended database. It returns a non-zero process status when
connection, migrations, required tables, or seeding fail.
