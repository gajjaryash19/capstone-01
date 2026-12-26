# 4. Tools and Technology

## 4.1 Technology Stack and Justification

| Layer | Chosen Technology | Alternatives Considered | Why Chosen / Trade-Off Accepted |
|---|---|---|---|
| **Web framework** | React 19 + TypeScript + Vite 8 | Next.js, Vue 3, plain CRA | Fast Vite builds (`~1.75 s` production build), strong static typing, mature ecosystem for charts/testing, and clean SPA deployment. Trade-off: no server-side rendering (acceptable for a private analytics app; SEO handled via static metadata for `/` and legal pages). |
| **Styling & UI** | Tailwind CSS 4 + Radix UI + Lucide React | Material UI, Chakra UI, custom CSS only | Semantic dark/light CSS tokens with minimal runtime CSS overhead and accessible keyboard-navigable primitives. Trade-off: utility classes require discipline for consistency. |
| **Data fetching & state** | TanStack React Query 5 + Zustand | Redux Toolkit, raw `fetch` + `useEffect` | Automatic request caching, retries, invalidation on dataset switch/upload, and lightweight client store for experience/UI preferences without Redux boilerplate. |
| **Charts & motion** | Recharts 3, GSAP 3 + ScrollTrigger, Lenis, Motion, native WAAPI | Chart.js, D3 direct, Framer-only, Barba.js | Composable React charts isolated in a lazy chunk (`vendor-recharts`, `123.22 kB` gzip); scroll storytelling isolated in `vendor-gsap-lenis` (`50.95 kB` gzip); cross-scene transitions run via native WAAPI/rAF (`ADR-007`) so entry JS stays lean (`45.16 kB` gzip vs `82.32 kB` budget). |
| **Backend API** | FastAPI 0.165 + Uvicorn + Pydantic v2 | Django REST, Flask, Express/Node | Native Python compatibility with `clv_core/` and `scikit-learn`, automatic OpenAPI 3.1 schema generation (`docs/api/openapi.yaml`), strict request/response validation, and async ASGI middleware. Trade-off: single-language Python server means CPU-bound training must be offloaded to the worker process. |
| **ORM & migrations** | SQLAlchemy 2 + Alembic (revisions `0001`–`0009`) | Raw `psycopg2`, Tortoise ORM, Prisma | Mature transaction control, composite primary/foreign keys, `Numeric` decimal safety, and deterministic schema migrations integrated cleanly with RLS DDL helpers. |
| **Database** | PostgreSQL 16+ (with RLS) | SQLite, MySQL, MongoDB | Exact `NUMERIC` arithmetic, native Row-Level Security (`vyora_current_owner_id()`), `FOR UPDATE SKIP LOCKED` job queues, and full parity with managed Supabase PostgreSQL. Trade-off: developers must run PostgreSQL locally or via Docker. |
| **Authentication** | Supabase Auth (JWKS `ES256`/`RS256` + `HS256` fallback) | Custom password/JWT service, Auth0 | Eliminates custom password storage and reset-email infrastructure while supporting OAuth and asymmetric JWKS key rotation. Trade-off: team sharing requires a custom access-token hook for top-level `email_verified`. |
| **Machine learning** | Python, pandas, NumPy, SciPy, scikit-learn (`RandomForestRegressor`) | XGBoost/LightGBM, deep learning, PyMC | Fast CPU training on SMB CSVs (hundreds to tens of thousands of rows), interpretable feature importances, tree-quantile prediction intervals, fixed seeds, and zero GPU dependency. Trade-off: trees do not extrapolate smoothly beyond extreme historical spend values. |
| **Background queue** | PostgreSQL `upload_jobs` + `backend/app/worker.py` | Celery + Redis, RabbitMQ | Zero extra broker infrastructure; atomic claiming via `SKIP LOCKED`, cancellation flags, and heartbeats inside the existing database. Trade-off: lower throughput than dedicated brokers at extreme scale (sufficient for SMB upload volumes). |

## 4.2 Development Tools

| Category | Tools Used |
|---|---|
| **IDE / Editors** | VS Code / JetBrains IntelliJ (workspace configs present locally, gitignored) |
| **Version control & CI** | Git, GitHub, GitHub Actions (`.github/workflows/ci.yml`) |
| **Linting & formatting** | ESLint 10, TypeScript `tsc -b`, Prettier 3 (frontend); custom secret/OpenAPI scanners (`scripts/`) |
| **Testing** | Pytest 9 + `pytest-cov` (branch coverage), Vitest 5 + Testing Library + MSW 3, Playwright 1.66 + `@axe-core/playwright`, Lighthouse CI 0.17 |
| **Containerization & security** | Docker, Docker Compose v2, Nginx unprivileged Alpine image, Trivy container vulnerability scanner |
| **API specification** | FastAPI OpenAPI 3.1 exported to `docs/api/openapi.yaml` and `docs/api/openapi.json` |
| **Diagrams & screenshots** | Headless Google Chrome + Playwright rendering SVG/HTML diagrams and live app screenshots to PNG |

## 4.3 Hardware and Software Requirements

### Developer Machine

- **OS:** Linux, macOS, or Windows 10/11 (PowerShell or Bash)
- **CPU / RAM:** 2+ cores, 8 GB RAM recommended (16 GB comfortable for Docker + UCI workbook rerun)
- **Disk:** 2 GB free (plus ~100 MB if downloading `online_retail_II.xlsx` and ~1.5 GB for Docker images)
- **Software:**
  - Python 3.11+ (CI and Docker pin **Python 3.14**)
  - Node.js 20+ and npm 10+ (CI and Docker pin **Node.js 24**)
  - PostgreSQL 16+ (native service or via Docker Compose v2)
  - Git and optional Docker Engine / Docker Compose v2

### End User

- Any modern desktop, tablet, or mobile browser supporting ES2023 and WebGL2 (graceful fallback if WebGL2 is unavailable): Chrome, Firefox, Edge, or Safari (latest two major versions)
- Active internet connection to reach the hosted SPA, API, and Supabase Auth endpoint
- Optional CSV/TSV order export (UTF-8, up to 20 MB / 250,000 rows) to train custom store datasets

## 4.4 Deployment Environment

Vyora separates static web hosting, containerized API serving, asynchronous worker execution, and managed database/auth (see `docs/guides/DEPLOYMENT_AND_HOSTING.md`):

- **Frontend (`frontend/web/Dockerfile`):** Multi-stage Node 24 Vite build served over HTTPS by unprivileged Nginx on port `8080`. Container startup injects runtime configuration into `/env-config.js` (`globalThis.__VYORA_ENV__`) via `frontend/web/docker/40-vyora-env.sh`. Also includes SPA routing configs for Vercel (`frontend/web/vercel.json`) and Netlify/Cloudflare (`frontend/web/public/_redirects`).
- **Backend API (`backend/Dockerfile`):** Multi-stage Python 3.14-slim image running Uvicorn on port `8000` with `--proxy-headers --forwarded-allow-ips *`, non-root `appuser`, health check on `GET /health`, and automatic disabling of `/docs`, `/redoc`, and `/openapi.json` when `ENVIRONMENT=production` (unless `ENABLE_API_DOCS=true`).
- **Background Worker:** Same image invoked with `python -m backend.app.worker` (`USE_EXTERNAL_WORKER=true` on the API container) sharing PostgreSQL and the `vyora_artifacts` volume mounted at `/app/data/model_artifacts`.
- **Database & Auth:** Managed Supabase PostgreSQL 16 (`sslmode=require` enforced automatically for `supabase.co` / `pooler.supabase.com`) and Supabase Auth.

### 4.4.1 Environment Variables (Names Only)

| Scope | Variable Names |
|---|---|
| **Backend required** | `DATABASE_URL` |
| **Backend runtime & CORS** | `ENVIRONMENT`, `CORS_ORIGINS`, `ALLOW_LOCAL_CORS`, `ENABLE_API_DOCS`, `WEB_CONCURRENCY` |
| **Backend auth** | `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_JWT_SECRET` *(HS256 fallback only)*, `SUPABASE_JWT_AUDIENCE` |
| **Backend worker & ML** | `USE_EXTERNAL_WORKER`, `WORKER_POLL_INTERVAL_SECONDS`, `MODEL_ARTIFACTS_DIR` |
| **Backend limits, cache & telemetry** | `UPLOAD_RATE_LIMIT_MAX_REQUESTS`, `UPLOAD_RATE_LIMIT_WINDOW_SECONDS`, `UPLOAD_MAX_CONCURRENT_JOBS`, `PREVIEW_RATE_LIMIT_MAX_REQUESTS`, `PREVIEW_RATE_LIMIT_WINDOW_SECONDS`, `SUMMARY_CACHE_TTL_SECONDS`, `SENTRY_DSN`, `SENTRY_TRACES_SAMPLE_RATE` |
| **Backend DB pool tuning** | `DB_ECHO`, `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_RECYCLE`, `DB_POOL_TIMEOUT`, `DB_CONNECT_TIMEOUT` |
| **Frontend (`frontend/web/.env.example`)** | `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` *(public key only — `service_role` and `sb_secret_*` blocked at startup)* |
| **Docker Compose overrides** | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DOCKER_POSTGRES_PORT`, `DOCKER_DATABASE_URL`, `DOCKER_CORS_ORIGINS`, `DOCKER_API_PORT`, `DOCKER_WEB_PORT`, `VYORA_PROD` |

Templates live at `.env.example`, `.env.staging.example`, `.env.production.example`, `backend/.env.example`, and `frontend/web/.env.example`.

### 4.4.2 Deployment Steps (First-Time Setup)

1. Provision a PostgreSQL 16 database (or Supabase project) and configure Supabase Auth redirect URLs plus the optional `custom_access_token_hook` for verified-email workspace sharing (`docs/guides/SUPABASE_AUTH_SETUP.md`).
2. Run database migrations against the target `DATABASE_URL`: `python -m alembic upgrade head`.
3. Optionally seed the read-only demo dataset from committed exports: `python -m backend.app.cli.seed`.
4. Deploy `backend/Dockerfile` as two services (**API** and **worker**) sharing the PostgreSQL URL and artifact volume, setting `ENVIRONMENT=production`, explicit HTTPS `CORS_ORIGINS`, `USE_EXTERNAL_WORKER=true`, and optional `SENTRY_DSN`.
5. Deploy `frontend/web/` (Vercel/Netlify/Cloudflare or `frontend/web/Dockerfile`) pointing `VITE_API_BASE_URL` at the API origin and supplying public Supabase variables.
6. Verify the live deployment with `python scripts/deploy_smoke.py --base-url https://<api-host> --expect-docs-disabled` and verify DB tables/RLS with `python -m backend.app.cli.verify_supabase`.

### 4.4.3 Model Artifacts

Offline benchmark outputs are committed as small CSV/JSON files in `ml/data/exports/` (~4.0 MB total). Runtime trained `.joblib` artifacts from user CSV uploads are written to `MODEL_ARTIFACTS_DIR` (`data/model_artifacts/{owner_id}/`), verified with SHA-256 digests in `model_runs.artifact_hash`, and excluded from Git via `.gitignore`.

---

**Navigation:** [← Previous: 3. Project Profile](03-PROJECT-PROFILE.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 5. Feasibility Study →](05-FEASIBILITY-STUDY.md)
