# Architecture Decision Records (ADRs) (`F-102`)

## ADR-001: PostgreSQL-Only Runtime & Composite Tenant Scoping with RLS
- **Decision**: Require PostgreSQL (`DATABASE_URL`) across development, CI, and production (no SQLite fallback) and scope all tenant tables (`workspaces`, `datasets`, `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`, `upload_jobs`, `validation_reports`, `audit_logs`, `column_mapping_presets`, `workspace_members`) by `owner_id`, enforced in both SQLAlchemy queries and PostgreSQL Row-Level Security (`vyora_current_owner_id()`).
- **Rationale**: Prevents SQL dialect drift, allows sharing the read-only `system` demo dataset alongside private tenant uploads, and defends against IDOR even at the database layer.

## ADR-002: Shared `clv_core` Package Across Offline Pipeline & Live Backend
- **Decision**: Centralize transaction cleaning (`clean_csv_transactions`, `validate_csv_transactions`), leakage-free RFM snapshot engineering (`build_feature_snapshot`), and CLV modeling (`train_and_predict_clv`) in root package `clv_core/`.
- **Rationale**: Guarantees identical cleaning rules, feature definitions, and out-of-time evaluation math between offline UCI research (`ml/`) and live user CSV uploads (`backend/`).

## ADR-003: Out-of-Time Random Forest with Linear, BG/NBD, & Naive Benchmarks
- **Decision**: Publish signed 90-day net-revenue forecasts using `RandomForestRegressor` with temporal `train -> validation` tuning and tree-quantile + holdout-calibrated spend intervals, benchmarked against `LinearRidgeBaseline`, `BGNBD_GammaGamma`, `baseline_prev90`, `baseline_rate`, and `baseline_zero`.
- **Rationale**: Captures non-linear recency/frequency/returns interactions (including negative net returns without artificial clipping) while providing classic probabilistic and simple linear baselines, bootstrap significance tests, and Gains/Lift curves for transparent evaluation.

## ADR-004: PostgreSQL-Backed Background Worker (`backend/app/worker.py`)
- **Decision**: Persist upload job payloads and queue state in `upload_jobs` and process heavy CSV training via `SELECT ... FOR UPDATE SKIP LOCKED` in `backend/app/worker.py` (with `USE_EXTERNAL_WORKER=false` local fallback to `BackgroundTasks`).
- **Rationale**: Keeps the FastAPI web process responsive during large CSV training without introducing an extra Redis/Celery broker dependency.

## ADR-007: Native WAAPI Cross-Scene Transitions (No Barba.js in React SPA)
- **Decision**: Implement cross-scene page transitions (`landing`, `auth`, `ambient`, `legal`, `404`) via `ExperienceShell`, `SceneTransitionCurtain`, and `VyoraCurtainChrome` using native Web Animations API + `requestAnimationFrame` and CSS compositor transforms rather than `@barba/core`.
- **Rationale**: Barba.js targets multi-page server-rendered HTML by fetching full documents and swapping `[data-barba="container"]` nodes, which conflicts with this React 19 + React Router v7 SPA (rewriting all routes to `/index.html`) and would tear down `AuthProvider`, TanStack Query caches, and the persistent `VyoraDotMark` WebGL canvas. Native WAAPI runs off the main thread during lazy chunk mounts while preserving strict entry-bundle budgets and `prefers-reduced-motion` support. *(Numbered `ADR-007` to avoid colliding with `ADR-005`/`ADR-006` in `docs/report/09-ARCHITECTURE-DIAGRAM.md`.)*
