# Project Setup Guide

Complete instructions for setting up and running **Vyora** (`capstone-01`) from a fresh GitHub clone, either with Docker Compose or directly on your host machine.

---

## 1. Clone the Repository

```bash
git clone https://github.com/gajjaryash19/capstone-01.git
cd capstone-01
```

---

## 2. Prerequisites

Choose one workflow:

### Option A: Docker (Recommended)

- **Docker Engine** and **Docker Compose v2** (`docker compose`)
- On Linux, make sure the Docker daemon is running and your user has permission to access `/var/run/docker.sock`:

  ```bash
  sudo systemctl enable --now docker
  sudo usermod -aG docker "$USER"
  ```

  Log out and log back in (or run `newgrp docker` in your current shell), then verify:

  ```bash
  docker info
  ```

### Option B: Local Host Development (Without Docker)

- **Node.js** v20+ (required for local development; Docker/CI uses v24) and **npm** v10+
- **Python** 3.11 or newer (for local development; Docker/CI uses Python 3.14)
- **PostgreSQL** 16+ (local PostgreSQL instance or managed Supabase PostgreSQL — `DATABASE_URL` is required; SQLite is not supported)

### Authentication (Optional for landing page, required for `/app/*`)

- A **Supabase** project for authentication (`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`). See [SUPABASE_AUTH_SETUP.md](./SUPABASE_AUTH_SETUP.md) for full Supabase project setup.

---

## 3. Environment Configuration

Create the root environment file from the template (never commit `.env` or real credentials):

```bash
# Linux / macOS
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

For local Vite development (`npm run dev` without Docker), also create `frontend/.env`:

```bash
# Linux / macOS
cp frontend/.env.example frontend/.env
```

```powershell
# Windows PowerShell
Copy-Item frontend/.env.example frontend/.env
```

### Environment Variables Reference

| Variable                                              | Scope                            | Default / Example                                                                         | Purpose                                                                                                                                                                                                      |
| ----------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                                        | Local backend, Alembic, `pytest` | `postgresql://user:password@localhost:5432/clv`                                           | PostgreSQL connection string for local host runs                                                                                                                                                             |
| `CORS_ORIGINS`                                        | Local backend                    | `http://localhost:5173`                                                                   | Comma-separated allowed frontend origins                                                                                                                                                                     |
| `VITE_API_BASE_URL`                                   | Frontend (local & Docker)        | `http://localhost:8000`                                                                   | FastAPI base URL called by the browser                                                                                                                                                                       |
| `VITE_SUPABASE_URL`                                   | Frontend & Docker API            | `https://<project-ref>.supabase.co`                                                       | Supabase project URL for auth and JWKS verification (JWKS is used to securely verify user tokens; see [What is JWKS?](https://auth0.com/docs/secure/tokens/json-web-tokens/json-web-key-sets) for more info) |
| `VITE_SUPABASE_PUBLISHABLE_KEY`                       | Frontend                         | Public publishable / `anon` key                                                           | Client-side Supabase public key (never use `service_role` or `sb_secret_*`)                                                                                                                                  |
| `SUPABASE_JWT_SECRET`                                 | Backend (optional)               | _(unset)_                                                                                 | Only set if your Supabase project uses HS256 JWTs (legacy projects); for most users, leave unset as ES256/RS256 tokens are verified automatically via `SUPABASE_URL` JWKS.                                   |
| `SUPABASE_JWT_AUDIENCE`                               | Backend (optional)               | `authenticated`                                                                           | Expected Supabase JWT `aud` claim                                                                                                                                                                            |
| `DOCKER_POSTGRES_PORT`                                | Docker Compose (optional)        | `5433`                                                                                    | Host port mapped on `127.0.0.1` to the `db` container's port `5432` (avoids colliding with local Postgres on `5432`)                                                                                         |
| `DOCKER_DATABASE_URL`                                 | Docker Compose (optional)        | `postgresql://postgres:postgres@db:5432/vyora`                                            | Overrides the DB URL used by `migrate`, `seed`, and `api` containers without conflicting with host `.env` `DATABASE_URL`                                                                                     |
| `DOCKER_CORS_ORIGINS`                                 | Docker Compose (optional)        | `http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173,http://127.0.0.1:5173` | Allowed CORS origins inside the `api` container                                                                                                                                                              |
| `DOCKER_API_PORT`                                     | Docker Compose (optional)        | `8000`                                                                                    | Host port exposed for the `api` container                                                                                                                                                                    |
| `DOCKER_WEB_PORT`                                     | Docker Compose (optional)        | `8080`                                                                                    | Host port exposed for the `web` container                                                                                                                                                                    |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Docker Compose `db` (optional)   | `postgres` / `postgres` / `vyora`                                                         | Credentials and database name for the bundled `db` container                                                                                                                                                 |

### Supabase Redirect URLs

In your Supabase Dashboard under **Authentication → URL Configuration**, add the callback URLs for whichever frontend port you run:

- **Docker frontend (`http://localhost:8080`):**
  - `http://localhost:8080/login`
  - `http://localhost:8080/reset-password`
  - `http://localhost:8080/app/**`
- **Local Vite dev (`http://localhost:5173`):**
  - `http://localhost:5173/login`
  - `http://localhost:5173/reset-password`
  - `http://localhost:5173/app/**`

> Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, the public landing page (`/`) still works and the login page renders a _"Supabase Setup Required"_ notice without crashing. Protected `/app/*` API endpoints require a valid Supabase user JWT.

---

## 4. Running with Docker Compose

`docker-compose.yml` orchestrates the full stack:

1. **`db`** (`postgres:16-alpine`): PostgreSQL 16 database with persistent volume `vyora_pgdata`, bound to `127.0.0.1:5433` on the host (`5432` inside the Docker network).
2. **`migrate`**: Runs `python -m alembic upgrade head` after `db` is healthy, then exits.
3. **`api`** (`backend/Dockerfile`): Multi-stage Python 3.14 FastAPI/Uvicorn server on port `8000`, waiting on `migrate` and healthchecked via `GET /health`.
4. **`web`** (`frontend/Dockerfile`): Multi-stage Node 24 Vite build served by unprivileged Nginx on port `8080`, waiting on `api` health and injecting runtime environment variables into `/env-config.js` via `frontend/docker/40-vyora-env.sh`.
   - _This script generates an `/env-config.js` file at container startup, making environment variables available to the frontend at runtime (see [Vite: Exposing Environment Variables](https://vitejs.dev/guide/env-and-mode.html))._
5. **`seed`** _(optional `seed` profile)_: Imports the baseline JSON exports from `data-pipeline/exports/` and computes RFM segments via `python -m backend.app.cli.seed`.

### Build and Start

```bash
docker compose up -d --build
```

Check container status and logs:

```bash
docker compose ps
docker compose logs -f api web
```

### Seed the Baseline Dataset (Optional)

When starting from an empty database, you can either upload a CSV directly in the UI at `/app/upload` (a built-in sample CSV is available via **Use Sample CSV**) or load the checked-in UCI Online Retail II baseline exports:

```bash
docker compose --profile seed run --rm seed
```

### Verify the Running Stack

- **Web App:** `http://localhost:8080`
- **Backend Health:** `http://localhost:8000/health?detailed=true` (returns `{"status":"healthy","database":"connected"}`)
- **API Docs (Swagger):** `http://localhost:8000/docs`

### Stop or Reset Containers

```bash
# Stop containers while keeping the database volume
docker compose down

# Stop containers AND delete the Postgres volume (resets database data)
docker compose down -v
```

### Using an External / Supabase PostgreSQL with Docker

If you want the Dockerized `api` and `migrate` containers to connect to an external PostgreSQL database instead of the bundled `db` container, set `DOCKER_DATABASE_URL` in `.env` before running `docker compose up`:

```dotenv
DOCKER_DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
```

---

## 5. Running Locally Without Docker

### Step 1: Prepare PostgreSQL

Create a local PostgreSQL database matching `DATABASE_URL` in `.env` (for example, `clv`), or point `DATABASE_URL` to your Supabase PostgreSQL connection string.

### Step 2: Quick Start (Automated Script)

From the repository root, install root helper dependencies once if needed, then run:

```bash
npm install
npm run dev
```

> **Note:** Ensure that `scripts/dev_all.mjs` exists at the repository root. If it is missing, check the repository or create the script as needed.

`scripts/dev_all.mjs` automates local startup:
`scripts/dev_all.mjs` automates local startup:

- Copies `.env.example` → `.env` and `frontend/.env.example` → `frontend/.env` if missing
- Installs `frontend/node_modules` if missing
- Creates `.venv/` and installs `backend/requirements.txt`
- Runs `python -m alembic upgrade head`
  Use `npm run preview` to run the backend alongside `vite preview` instead of the dev server.

> `npm run dev` starts the Vite development server with hot module replacement for rapid development, while `npm run preview` runs a production-like build using Vite's preview server to simulate how the app will behave after deployment.

Use `npm run preview` to run the backend alongside `vite preview` instead of the dev server.

### Step 3: Manual Local Setup

#### Backend (`backend/`)

```bash
# Linux / macOS
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
python -m alembic upgrade head
python -m backend.app.cli.seed   # Optional: seed baseline exports
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

```powershell
# Windows PowerShell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
python -m alembic upgrade head
python -m backend.app.cli.seed   # Optional: seed baseline exports
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Useful backend CLIs (run from repository root):

```bash
python -m backend.app.cli.import_pipeline --dry-run   # Validate exports without committing
python -m backend.app.cli.import_pipeline             # Import data-pipeline/exports/*.json
python -m backend.app.cli.score_segments              # Score RFM segments & churn risk
python -m backend.app.cli.verify_supabase             # Check DB connectivity, tables & auth schema
```

#### Frontend (`frontend/`)

In a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`.

---

## 6. Offline Data Pipeline Setup (Optional)

Only required if you want to regenerate `data-pipeline/exports/` from the raw UCI Online Retail II Excel workbook (not committed to Git; place locally at `data/raw/online_retail_II.xlsx`):

```bash
python data-pipeline/modeling.py

# (Optional) Run tests to validate the data pipeline scripts
pytest data-pipeline/tests -q
python data-pipeline/modeling.py
pytest data-pipeline/tests -q
```

See [data-pipeline/README.md](../data-pipeline/README.md) for policy and export details.

---

## 7. Verification & Quality Checks

### Backend Tests

Requires a running PostgreSQL instance via `DATABASE_URL` or `TEST_DATABASE_URL` (tests create and drop isolated temporary schemas):

> **Note:** The example below uses `127.0.0.1:5433`, which is the default Docker mapping for the database container unless you have changed `DOCKER_POSTGRES_PORT` in your `.env` file.

```bash
# Using local Postgres (from .env)
.venv/bin/python -m pytest -v

# Or using the running Docker Postgres container on port 5433
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/vyora .venv/bin/python -m pytest -v
```

### Frontend Checks

Run from the repository root with `--prefix frontend` (or inside `frontend/`):

```bash
npm --prefix frontend run format:check    # Checks code formatting using Prettier
npm --prefix frontend run lint           # Runs ESLint for code quality
npm --prefix frontend run test           # Runs unit tests
npm --prefix frontend run build          # Builds the frontend for production
npm --prefix frontend run check:size     # Checks bundle size
npm --prefix frontend run test:e2e       # Playwright smoke tests (requires Chromium/Chrome)
```

For additional testing and API details, see [docs/testing/README.md](./testing/README.md) and [docs/api/README.md](./api/README.md).

---

## 8. Troubleshooting

- **Docker `permission denied` on `/var/run/docker.sock`:** Add your user to the `docker` group (`sudo usermod -aG docker "$USER"`), start a new login session or run `newgrp docker`, and confirm `docker info` succeeds.
- **Port `5432` already in use:** `docker-compose.yml` maps the `db` container to `127.0.0.1:5433` by default so it can coexist with a local PostgreSQL service on `5432`. Set `DOCKER_POSTGRES_PORT` in `.env` if you want a different host port.
- **Port `8000` or `8080` already in use:** Stop any locally running Uvicorn/dev server on `8000`, or set `DOCKER_API_PORT` / `DOCKER_WEB_PORT` (and update `VITE_API_BASE_URL` / `DOCKER_CORS_ORIGINS` accordingly).
- **`DATABASE_URL` validation error on startup:** Ensure `DATABASE_URL` starts with `postgresql://`, `postgres://`, or `postgresql+...` (SQLite is unsupported).
- **Auth redirects fail or show _"Supabase Setup Required"_:** Confirm `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are real project values (not placeholders) in `.env` (for Docker) or `frontend/.env` (for Vite dev), and verify that `http://localhost:8080/**` and `http://localhost:5173/**` are allowlisted in the Supabase Dashboard under **Authentication → URL Configuration**. Restart the `web` container (`docker compose up -d web`) after changing `.env` so `env-config.js` regenerates.
- **Empty dashboard after signing in:** Upload a CSV at `/app/upload` (or click **Use Sample CSV**) or seed the baseline dataset with `docker compose --profile seed run --rm seed`.
