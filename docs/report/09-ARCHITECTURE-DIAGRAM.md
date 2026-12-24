# 9. Architecture Diagram

## 9.1 System Architecture

![System Architecture Diagram](../diagrams/architecture.png)

*Figure 9.1: End-to-end architecture of Vyora across the React 19 web client (`frontend/web/`), Supabase Auth, FastAPI API server (`backend/app/`), PostgreSQL-backed background worker (`backend/app/worker.py`), shared analytics core (`clv_core/`), offline ML pipeline (`ml/`), PostgreSQL 16 with Row-Level Security, and `.joblib` artifact storage.*

### Component Summary

- **Web Client (`frontend/web/`):** React 19 SPA communicating solely over HTTPS JSON (with Bearer JWT) to `/api/v1/*`. Served statically by Vercel/Netlify/Cloudflare or unprivileged Nginx (`frontend/web/Dockerfile`) with runtime env injection via `/env-config.js`.
- **Managed Identity (Supabase Auth):** Issues asymmetric `ES256`/`RS256` JWTs (or optional legacy `HS256`) for email/password and Google OAuth logins; exposes public keys via JWKS so FastAPI verifies tokens locally without per-request auth round-trips after cache warm-up.
- **FastAPI API (`backend/app/`):** Pure ASGI middleware stack (`RequestIdMiddleware` → `CORSMiddleware` → `SecurityHeadersMiddleware` → `GZipMiddleware`) fronting thin route handlers (`api/routes/`), Pydantic v2 schemas (`schemas/`), domain services (`services/`), and SQLAlchemy 2 ORM models (`db/models/`).
- **Background Worker (`backend/app/worker.py`):** Dedicated process polling `upload_jobs` using `SELECT ... FOR UPDATE SKIP LOCKED` to execute CPU-intensive CSV cleaning, training, evaluation, drift checks, and scheduled retrains without blocking API request threads.
- **Shared Core (`clv_core/`):** Framework-agnostic Python package imported identically by both offline research (`ml/`) and live serving (`backend/`).
- **Offline ML Pipeline (`ml/`):** Batch scripts processing the local UCI Online Retail II workbook and emitting compact JSON/CSV baseline exports into `ml/data/exports/`.
- **Persistence (PostgreSQL 16 + RLS):** Twelve tenant-scoped tables enforcing composite keys and Row-Level Security (`vyora_current_owner_id()`, `vyora_can_read_owner()`, `vyora_can_edit_owner()`). Trained `.joblib` model artifacts reside on a shared volume (`MODEL_ARTIFACTS_DIR`, default `data/model_artifacts/`) indexed by SHA-256 hash.

## 9.2 Machine Learning Pipeline

![Machine Learning Pipeline Diagram](../diagrams/ml-pipeline.png)

*Figure 9.2: Dual-entry ML pipeline sharing `clv_core/cleaning.py`, `clv_core/features.py`, and `clv_core/models.py` across offline UCI batch runs (`ml/`) and live user CSV uploads (`backend/app/worker.py`), alongside the non-overlapping chronological evaluation schedule.*

Both offline research and live uploads pass through identical stages: (1) audited transaction cleaning preserving signed cancellations/returns, (2) leakage-free RFM snapshot construction strictly prior to each cutoff, (3) time-ordered model training (`RandomForestRegressor`, `seed=42`) benchmarked against naive, linear, and probabilistic baselines, (4) error/segment/rank/interval evaluation and drift tracking, and (5) persistence either to `ml/data/exports/` (offline) or PostgreSQL + `.joblib` artifacts (live).

## 9.3 Key Design Decisions

### ADR-001: PostgreSQL-Only Runtime with Composite Tenant Scoping and RLS

- **Decision:** Require PostgreSQL (`DATABASE_URL`) across development, CI, and production (no SQLite fallback) and isolate all 12 tenant tables using composite `(owner_id, dataset_id, ...)` keys plus PostgreSQL Row-Level Security.
- **Reasoning:** Eliminates SQL dialect drift between tests and production, supports exact `NUMERIC` currency arithmetic, enables sharing the read-only `system` demo dataset alongside private uploads, and defends against IDOR bugs directly at the database layer.
- **Alternatives considered:** SQLite for local dev/tests; application-only `WHERE owner_id = :id` filtering.
- **Trade-off accepted:** Contributors must install PostgreSQL locally or run Docker Compose to execute the API and database-backed pytest suite.

### ADR-002: Shared `clv_core/` Package Across Offline `ml/` and Live `backend/`

- **Decision:** Centralize transaction cleaning, leakage-free RFM feature snapshots, ML modeling, evaluation diagnostics, and rule-based segmentation in the root `clv_core/` package imported by both `ml/` and `backend/`.
- **Reasoning:** Guarantees identical cleaning rules, feature definitions, and evaluation math between offline UCI benchmarking and live user CSV uploads (verified directly by `backend/tests/test_clv_core_and_schema_v2.py`).
- **Alternatives considered:** Duplicating feature code inside `backend/`; making `backend/` import directly from `ml/`.
- **Trade-off accepted:** Container builds (`backend/Dockerfile`) must copy `clv_core/` alongside `backend/`, and changes to `clv_core/` must remain compatible with both consumers.

### ADR-003: Out-of-Time `RandomForestRegressor` with Honest Multi-Model Benchmarks

- **Decision:** Publish signed 90-day net-revenue forecasts using `RandomForestRegressor` evaluated on chronological `train → validation → test` splits against `baseline_prev90`, `baseline_rate`, `baseline_zero`, `LinearRidgeBaseline`, and `BGNBD_GammaGamma`, without clipping negative returns.
- **Reasoning:** Captures non-linear recency/frequency/return interactions on zero-inflated data while maintaining full transparency—showing explicitly where simpler baselines win specific metrics (such as `baseline_rate` RMSE on Test).
- **Alternatives considered:** Random K-fold splits; clipping returns to `>= 0`; reporting single `R²` or percentage "accuracy"; opaque AutoML/deep learning.
- **Trade-off accepted:** Trees cannot extrapolate far beyond maximum training spend, and extreme retail outliers remain visible in RMSE.

### ADR-004: PostgreSQL-Backed Asynchronous Worker (`backend/app/worker.py`)

- **Decision:** Store queued CSV upload payloads and state transitions in `upload_jobs` and process training in a dedicated worker container using `SELECT ... FOR UPDATE SKIP LOCKED` (with `USE_EXTERNAL_WORKER=false` local fallback to FastAPI `BackgroundTasks`).
- **Reasoning:** Keeps FastAPI responsive during multi-second CPU model training, supports cancellation/retry/heartbeats and scheduled retrains, and avoids operating a separate Redis/Celery broker stack.
- **Alternatives considered:** Synchronous in-request training; Celery + Redis / RabbitMQ.
- **Trade-off accepted:** Lower peak job throughput than dedicated message brokers and higher PostgreSQL row storage from retaining `csv_text` for retries/retrains.

### ADR-005: Model Execution Boundary (Worker-Trained, Batch-Persisted Predictions)

- **Decision:** Run ML training and scoring asynchronously inside the Python backend/worker (sharing `clv_core/`) and **persist batch predictions in PostgreSQL** rather than running a separate ML microservice or real-time inference server.
- **Reasoning:** Store owners upload CSV snapshots periodically (e.g., weekly/monthly), and dashboard reads only need indexed SQL lookups against `predictions`, `customer_metrics`, and `evaluation_metrics`. Keeping Python training inside `worker.py` avoids cross-service RPC latency, schema duplication, and extra deployment cost.
- **Alternatives considered:** Dedicated FastAPI/TorchServe ML microservice; on-demand real-time prediction per HTTP `GET`.
- **Trade-off accepted:** New transactions are reflected only after a new upload or scheduled retrain run completes, not instantaneously per order event.

### ADR-006: Modular Monolith over Microservices

- **Decision:** Keep routes, services, schemas, ORM models, and operational CLIs inside one cohesive FastAPI codebase (`backend/app/`) deployed as two roles (API and worker) from the same Docker image.
- **Reasoning:** Simplifies local setup, type sharing, atomic Alembic migrations, testing, and debugging for a small capstone team.
- **Alternatives considered:** Splitting auth, uploads, analytics, and ML into independent microservices.
- **Trade-off accepted:** Independent horizontal scaling of analytics reads vs upload endpoints relies on running separate API/worker container counts rather than separate codebases.

---

**Navigation:** [← Previous: 8. Users of the System](08-USERS-OF-THE-SYSTEM.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 10. UML Diagrams →](10-UML-DIAGRAMS.md)
