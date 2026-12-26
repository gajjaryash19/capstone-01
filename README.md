# Vyora — Customer Revenue Forecasting & Analytics Platform

Vyora is a multi-tenant web platform for historical customer analytics, deterministic rule-based RFM segmentation, honest out-of-time model evaluation, and **signed 90-day net-revenue forecasting** (a fixed-horizon revenue proxy—not lifetime profit or causal campaign lift). It combines an offline research pipeline benchmarked on the public UCI Online Retail II dataset (`ml/`) with a live self-service CSV upload and forecasting workspace (`frontend/web/` + `backend/`), both powered by a single shared analytics core (`clv_core/`).

---

## Problem Solved

Retail and e-commerce teams often struggle with analytics tools that drop cancellations/returns, evaluate ML models with random splits that leak future orders, hide baseline comparisons behind opaque "accuracy" scores, or drift between offline notebooks and live apps. Vyora preserves signed net revenue without clipping, enforces chronological leakage-free evaluation against simple/linear/probabilistic baselines, runs identical `clv_core/` rules across offline and live flows, and isolates every tenant with PostgreSQL Row-Level Security (RLS).

---

## Main Features

- **Narrative Homepage (`/`) & Legal Pages (`/privacy`, `/terms`):** Static monumental hero over a reactive WebGL2 dot-matrix field, FLIP buyer comparison ledger, sticky schematic spine, interactive sample cohort workbench, monograph closing footer, depth-parallax WAAPI scene transitions, and clean 404 recovery.
- **Executive Overview (`/app`):** Signed historical net revenue, total/mean expected 90-day spend, repeat purchase rate, cohort value share, drift status, and onboarding guide.
- **Customer Intelligence (`/app/customers`, `/app/customers/:id`):** Search, segment/risk/country filtering, sorting, pagination, quick-inspect drawer, feature drivers, and formula-safe CSV export.
- **Model Evaluation (`/app/evaluation`):** Validation/test MAE, RMSE, Bias vs naive baselines, Gains/Lift, Spearman rank, bootstrap intervals, provenance hashes, and saved model run history.
- **Predictions, Segments & Action Center (`/app/predictions`, `/app/segments`, `/app/insights`):** Ranked forecasts, 6 deterministic RFM tiers, and plain-language outreach queues (`Best going quiet`, `Likely to buy soon`, `Sleeping`).
- **Self-Service CSV Upload & Worker (`/app/upload`):** Drag-and-drop `.csv`/`.tsv` (up to 20 MB / 250k rows), remembered mapping presets, 5-row date/amount check, 6-stage progress tracker, cancel/retry, and drift detection.
- **Multi-Tenant Security & Team Sharing (`/app/profile`):** Supabase Auth (email/password + Google OAuth, JWKS), PostgreSQL RLS across all 12 tables, verified-email collaborator invites (`viewer`/`editor`), scheduled retrains, audit logs, and dataset/workspace deletion.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend (web)** | React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query 5, Zustand, Recharts 3, Radix UI, GSAP 3, Lenis, Motion |
| **Backend API** | Python 3.11+ (3.14 in CI/Docker), FastAPI 0.165, Uvicorn, SQLAlchemy 2, Alembic, Pydantic v2 |
| **Database** | PostgreSQL 16+ with Row-Level Security (no SQLite fallback) |
| **Auth** | Supabase Auth (email/password & Google OAuth; ES256/RS256 JWKS + optional HS256 fallback) |
| **Background Worker** | PostgreSQL-backed queue (`backend/app/worker.py`, `SELECT ... FOR UPDATE SKIP LOCKED`) |
| **ML & Shared Core** | Python, pandas, NumPy, SciPy, scikit-learn (`RandomForestRegressor`, `Ridge`, `GradientBoostingRegressor`) |
| **Testing & QA** | Pytest, Vitest, MSW, Playwright, Axe, Lighthouse CI, Trivy |
| **Deployment** | Docker Compose v2, Nginx (unprivileged), Vercel/Netlify/Cloudflare Pages (web), Render/Fly/Railway (API + worker), Supabase (DB + Auth) |

See [section 4 (`docs/report/04-TOOLS-AND-TECHNOLOGY.md`)](docs/report/04-TOOLS-AND-TECHNOLOGY.md) for stack justifications and trade-offs.

---

## Repository Structure

```text
capstone-01/
├── README.md
├── .gitignore
├── .dockerignore
├── .env.example                    # Root env template (Docker Compose + local backend)
├── .env.staging.example
├── .env.production.example
├── alembic.ini                     # Alembic configuration pointing to backend/migrations
├── docker-compose.yml              # db + migrate + api + worker + web (+ optional seed profile)
├── package.json                    # Root convenience scripts (--prefix frontend/web)
├── pytest.ini                      # Discovers backend/tests and ml/tests
├── CITATION.cff                    # Software & UCI Online Retail II citation metadata
│
├── clv_core/                       # Shared analytics core (imported by both backend/ and ml/)
│   ├── cleaning.py
│   ├── config.py
│   ├── features.py
│   ├── models.py
│   └── segmentation.py
│
├── backend/
│   ├── app/
│   │   ├── api/                    # FastAPI router, deps, and route handlers (/api/v1/*)
│   │   ├── cli/                    # import_pipeline, score_segments, seed, verify_supabase
│   │   ├── core/                   # config, auth (JWKS), cache, exceptions, logging, observability, rate_limit
│   │   ├── db/                     # session, base, queries, rls, and 12 SQLAlchemy ORM models
│   │   ├── ml/                     # clv_trainer.py (serving wrapper around clv_core)
│   │   ├── schemas/                # Pydantic v2 request/response contracts
│   │   ├── services/               # Domain services (summary, customer, evaluation, csv_upload, worker, etc.)
│   │   ├── main.py                 # FastAPI app factory & middleware stack
│   │   └── worker.py               # Async PostgreSQL-backed training & retrain worker
│   ├── migrations/                 # Alembic revisions 0001 -> 0009
│   ├── tests/                      # Backend, RLS, contract, security & worker pytest suite
│   ├── .env.example                # Backend-specific env variable names
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   └── README.md
│
├── frontend/
│   └── web/                        # Web client (React 19 + TypeScript + Vite 8)
│       ├── public/                 # Static fonts, icons, webmanifest, _redirects, env-config.js
│       ├── src/
│       │   ├── app/                # Providers, router, layouts (AppLayout, AuthLayout, LegalPageLayout), routes/
│       │   ├── assets/
│       │   ├── components/         # Shared brand, feedback, navigation & UI primitives
│       │   ├── config/             # Env validation & glossary
│       │   ├── context/            # AuthProvider & ThemeProvider
│       │   ├── experience/         # Reduced-motion, route announcer, transitions & Zustand store
│       │   ├── features/           # Domain modules (auth, clv-overview, customers, segments, upload, etc.)
│       │   ├── hooks/
│       │   ├── lib/                # API client, CSV sanitizer, formatters, motion, prefetch, SEO, Supabase
│       │   ├── services/           # Typed API & Auth service clients
│       │   ├── styles/             # Tailwind CSS v4 theme tokens, typography & animations
│       │   └── test/               # Vitest setup & MSW handlers
│       ├── e2e/                    # Playwright E2E smoke & Axe accessibility tests
│       ├── docker/                 # Nginx config & runtime env injection script
│       ├── .env.example
│       ├── Dockerfile
│       ├── package.json
│       ├── vercel.json
│       ├── vite.config.ts
│       ├── vitest.config.ts
│       └── README.md
│
├── ml/                             # Offline ML pipeline (training, evaluation & baseline exports)
│   ├── src/                        # clean.py, config.py, features.py, handoff.py, modeling.py, rerun_local.py, validate_second_dataset.py
│   ├── data/
│   │   ├── README.md               # UCI Online Retail II download & licensing instructions
│   │   └── exports/                # Committed small baseline JSON/CSV exports (~4.0 MB)
│   ├── tests/                      # Leakage, cutoff, zero-spend & pipeline unit tests
│   ├── requirements.txt
│   └── README.md
│
├── scripts/                        # check_secrets, check_openapi, check_bundle_size, dev_all, deploy_smoke, load_smoke, worker_smoke, restore_smoke
│
└── docs/
    ├── README.md                   # Documentation hub & directory map
    ├── report/                     # 14-section capstone report (01–14)
    ├── api/                        # openapi.yaml & openapi.json + API integration notes
    ├── data/                       # Data policy, dictionary, quality & model evaluation reports
    ├── demo/                       # Offline HTML slides, PDF, walkthrough video & viva guide
    ├── diagrams/                   # 8 PNG architecture & UML diagrams
    ├── guides/                     # Setup, deployment, Supabase auth, CSV guide, runbooks, ADRs
    ├── screens/                    # 15 PNG real UI screenshots (including empty & 404 states)
    └── testing/                    # Testing guide, release validation & roadmap audit
```

> This project has a responsive web client only (`frontend/web/`); there is no `frontend/mobile/` folder. Once approved by the project guide, the signed certificate is committed as `docs/Certificate.pdf`.

---

## Installation & Setup

### Prerequisites

- **Option A (Docker):** Docker Engine + Docker Compose v2.
- **Option B (Local):** Python 3.11+ (CI/Docker pin **3.14**), Node.js 20+ (CI/Docker pin **24**), npm 10+, and **PostgreSQL 16+** (required; SQLite is not supported).

### 1. Environment Configuration

Never commit real `.env` files or secrets.

```bash
# Linux / macOS
cp .env.example .env
cp frontend/web/.env.example frontend/web/.env

# Windows PowerShell
Copy-Item .env.example .env
Copy-Item frontend\web\.env.example frontend\web\.env
```

Key variables (names only; see `docs/report/04-TOOLS-AND-TECHNOLOGY.md` section 4.4.1 for the full table):
- **Root `.env` / Backend (`backend/.env.example`):** `DATABASE_URL` (PostgreSQL URL), `CORS_ORIGINS`, `SUPABASE_URL`, `SUPABASE_KEY` *(optional `SUPABASE_JWT_SECRET` for legacy HS256)*, `USE_EXTERNAL_WORKER`.
- **Frontend (`frontend/web/.env`):** `VITE_API_BASE_URL` (default `http://localhost:8000`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` *(public `anon`/publishable key only)*.

---

### Option A: Run Full Stack with Docker Compose

```bash
docker compose up -d --build
# Optional: seed the committed UCI Online Retail II baseline exports
docker compose --profile seed run --rm seed
```

- **Web App:** `http://localhost:8080`
- **Backend API:** `http://localhost:8000` (`http://localhost:8000/health?detailed=true`)
- **Swagger Docs (dev/non-prod):** `http://localhost:8000/docs`

### Option B: Run Locally Without Docker

#### Database & Backend (`backend/`)

```bash
# Linux / macOS
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
python -m alembic upgrade head
python -m backend.app.cli.seed          # Optional: import ml/data/exports/ + score RFM
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload

# Optional separate background worker (set USE_EXTERNAL_WORKER=true in .env):
python -m backend.app.worker
```

```powershell
# Windows PowerShell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
python -m alembic upgrade head
python -m backend.app.cli.seed
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

#### Web Frontend (`frontend/web/`)

```bash
cd frontend/web
npm install
npm run dev
```

Or run both backend and frontend together from the repository root: `npm run dev` (via `scripts/dev_all.mjs`). The web app runs on `http://localhost:5173`.

#### Offline ML Pipeline (`ml/`, optional)

Committed baseline exports are already in `ml/data/exports/`. To regenerate them locally (raw workbook is never committed; see [`ml/data/README.md`](ml/data/README.md)):

```bash
pip install -r ml/requirements.txt
python ml/src/rerun_local.py --input path/to/online_retail_II.xlsx
python ml/src/validate_second_dataset.py   # Synthetic EU B2B cross-business check
```

For a new authorized store export, use the [private intake and retraining CLI](docs/data/dataset_intake.md) before attempting to pool data.

---

## Testing & Verification

```bash
# Frontend checks (run from repository root)
npm run format:check
npm run lint
npm test
npm run build
npm run check:size

# Playwright E2E smoke tests (requires built bundle + Chrome/Chromium)
npm --prefix frontend/web run test:e2e

# Backend + ML tests (requires PostgreSQL via DATABASE_URL / TEST_DATABASE_URL)
pip install -r backend/requirements-dev.txt -r ml/requirements.txt
python scripts/check_secrets.py
python scripts/check_openapi.py
python -m alembic upgrade head
python -m pytest --cov=backend --cov=clv_core --cov-report=term-missing --cov-fail-under=80
```

See [`docs/testing/README.md`](docs/testing/README.md), [`docs/guides/setup.md`](docs/guides/setup.md), [`docs/guides/SUPABASE_AUTH_SETUP.md`](docs/guides/SUPABASE_AUTH_SETUP.md), and [`docs/guides/DEPLOYMENT_AND_HOSTING.md`](docs/guides/DEPLOYMENT_AND_HOSTING.md) for detailed instructions.

---

## Deployment

- **Web client:** Static HTTPS deploy via Vercel (`frontend/web/vercel.json`), Netlify/Cloudflare Pages (`frontend/web/public/_redirects`), or `frontend/web/Dockerfile` (Nginx on port `8080`).
- **API & worker:** Containerized via `backend/Dockerfile` on Render/Fly.io/Railway with `ENVIRONMENT=production`, explicit HTTPS `CORS_ORIGINS`, `USE_EXTERNAL_WORKER=true`, and shared `MODEL_ARTIFACTS_DIR` volume.
- **Database & Auth:** Managed Supabase PostgreSQL 16 (`sslmode=require`) and Supabase Auth.

Verify live deploys with `python scripts/deploy_smoke.py --base-url https://<api-host> --expect-docs-disabled`.

---

## Documentation Index

Browse the full [Documentation Hub](docs/README.md) or jump straight to a capstone report chapter in [`docs/report/`](docs/report/README.md):

| Section | Document | Covers |
|---|---|---|
| 1 | [Introduction](docs/report/01-INTRODUCTION.md) | Background, purpose, overview, audience |
| 2 | [Project Definition](docs/report/02-PROJECT-DEFINITION.md) | Problem statement, objectives, scope, constraints |
| 3 | [Project Profile](docs/report/03-PROJECT-PROFILE.md) | Key project facts at a glance |
| 4 | [Tools and Technology](docs/report/04-TOOLS-AND-TECHNOLOGY.md) | Stack justifications, requirements, deployment |
| 5 | [Feasibility Study](docs/report/05-FEASIBILITY-STUDY.md) | Technical, economic, operational, schedule, legal, risks |
| 6 | [Modules of the System](docs/report/06-MODULES-OF-THE-SYSTEM.md) | Modules, API conventions/endpoints, ML module |
| 7 | [Features of the System](docs/report/07-FEATURES-OF-THE-SYSTEM.md) | Role features, platform features, security & known gaps |
| 8 | [Users of the System](docs/report/08-USERS-OF-THE-SYSTEM.md) | Roles, permissions matrix, access patterns |
| 9 | [Architecture Diagram](docs/report/09-ARCHITECTURE-DIAGRAM.md) | System architecture, ML pipeline, ADRs |
| 10 | [UML Diagrams](docs/report/10-UML-DIAGRAMS.md) | Class, use case, sequence, and activity diagrams |
| 11 | [Database Design](docs/report/11-DATABASE-DESIGN.md) | ER diagram, 12-table data dictionary, RLS & indexes |
| 12 | [GUI Design](docs/report/12-GUI-DESIGN.md) | Real UI screenshots (public, workspace, empty & 404) |
| 13 | [MIS Reports Design](docs/report/13-MIS-REPORTS-DESIGN.md) | Management reports, sample layouts & SQL queries |
| 14 | [Conclusion and Future Scope](docs/report/14-CONCLUSION-AND-FUTURE-SCOPE.md) | Objectives achieved, test results, limitations, roadmap |

API specification: [`docs/api/openapi.yaml`](docs/api/openapi.yaml) (and [`docs/api/openapi.json`](docs/api/openapi.json)). Demo & viva guide: [`docs/demo/DEMO_AND_VIVA_GUIDE.md`](docs/demo/DEMO_AND_VIVA_GUIDE.md).

---

## Data Integrity Guarantees

- Monetary metrics report signed net revenue (default `GBP`), preserving cancellations and returns.
- The 90-day forecast is a fixed-horizon revenue proxy—not lifetime profit or causal marketing lift.
- RFM segments and churn indicators are deterministic rule-based scores, clearly distinguished from the trained `RandomForestRegressor` model.
- Missing optional columns render explicit unavailable indicators (`—` / `Not scored`) rather than invented values.
