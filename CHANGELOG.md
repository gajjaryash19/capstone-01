# Changelog

## Unreleased

## 1.0.0 — 2026-12-24

### V1 Release Polish, Fixes & Performance
- Fixed `BGNBDModel.predict` sign bug for `a < 1.0`, stale Parquet precedence in `ml/src/rerun_local.py`, and constant-forecast (`baseline_zero`) tie-break lift inflation in `clv_core/models.py` and `ml/src/modeling.py`.
- Vectorized `compute_permutation_drivers` & `insufficient_history_map`, batched `bootstrap_model_vs_baseline`, reused best fitted RF from temporal tuning, and eliminated large intermediate string/list allocations in `clv_core/cleaning.py`.
- Hardened backend security & reliability: rate-limited `POST /api/v1/uploads/{job_id}/retry`, fixed hardcoded `GBP` KPI currency in `summary_service.py`, added `Cache-Control: private, no-store` / CSP / prod HSTS headers, validated retry mapping JSON, sanitized unexpected job failure messages with `logger.exception`, constrained `delete_model_artifact` to `MODEL_ARTIFACTS_DIR` with streaming SHA-256 hashing, bounded in-memory rate-limiter bucket growth, skipped HTTPS clock checks for HS256 JWTs, rejected `service_role` tokens, fixed severity sorting for `churnRisk`, and slowed idle worker retrain polling from 1.5s to 30s.
- Hardened frontend V1 polish: lazy-loaded `CustomCursor`, removed unused GSAP plugins (`DrawSVGPlugin`, `ScrambleTextPlugin`), fixed `Tooltip` controlled/uncontrolled warning, fixed `LandingHero.tsx` Tailwind arbitrary descender padding, fixed `CustomerQuickInspectDrawer` dataset cache key, fixed `api-client` caller abort handling, fixed Nginx `location` security header inheritance & removed redundant `font/woff2` gzip, added HSTS & `/index.html` `no-cache` in `vercel.json`, added missing error/retry/race guards in Upload & Activity Log, synced privacy/sample copy, improved combobox/menu/nav a11y, added restrained Motion across dashboard views, and updated `site.webmanifest`.
- Added MIT `LICENSE`, updated `CITATION.cff` / OpenAPI / package versions to `1.0.0`, cleaned untracked legacy caches & leftover folders, and synced V1 docs with `m2-rf-v2` exports.
- Refined `LandingNav` CTA choreography: kept a single `Open Workspace` / `Try Vyora` button visible during the hero, revealed the top-bar pill via smooth grid expansion + Motion blur/slide/arrow entrance after `#hero-stage` exits the viewport, added asymmetric scroll fade-glide easing (`540ms` ease-out in / `380ms` drawer out), staggered Menu link reveals, removed the duplicate desktop Menu button, and styled `Profile & Settings` / `Create Account` as a matching pill.

### Previously Landed in 1.0.0 Cycle
- Added an [offline presentation and sample recording](docs/demo/DEMO_AND_VIVA_GUIDE.md) with UCI and simulated grocery results.
- Fixed Playwright sign-in and API mocks when the preview uses a custom port.
- Verified worker publication, workspace switching and deletion in Compose. Correlated route logs with response request IDs.
- Deferred desktop effects on mobile and cancelled pending transitions on unmount.
- Added pre-validation rolling forecasts, independent CSV evaluation and qualified metric matching.
- Added owner-only campaign exports from mapped contacts and dataset-specific lookup caching.
- Retire superseded successful job CSV copies when a replacement is published.

### Security & Tenant Isolation
- Added PostgreSQL/Supabase Row-Level Security (RLS) policies across all workspace and analytics tables (`0007_rls_audit_and_mappings`, `0008_worker_models_and_ml_upgrades`).
- Added per-user upload burst rate limiting (`429` + `Retry-After`) and concurrent upload caps.
- Locked down production CORS (HTTPS-only, no wildcards/localhost) and disabled public `/docs` in production by default.
- Added workspace data deletion (`DELETE /api/v1/workspace`) and a workspace Activity Log (`GET /api/v1/audit-logs`).

### CSV Uploads, Worker & Saved Models
- Added remembered CSV column mappings & formatting presets (`column_mapping_presets`), mixed-currency warnings, and optional product column mapping.
- Added dedicated PostgreSQL-backed background worker (`backend/app/worker.py`), 6 granular upload progress stages (`validating`, `cleaning`, `features`, `training`, `evaluating`, `saving`), cooperative job cancel/retry endpoints, and serialized model artifact saving with seed & SHA-256 provenance.

### ML, Evaluation & API Polish
- Added `LinearRidgeBaseline`, classic `BGNBD_GammaGamma` benchmark, leakage-free temporal tuning, trained purchase classifier vs rule-based check, nominal 80% spend intervals, Gains/Lift curves, Spearman rank correlation, paired bootstrap 95% CI significance checks, permutation forecast drivers, insufficient-history gating, and inter-upload cohort drift alerts.
- Added `X-Request-ID` tracing, automated `openapi.json` sync verification (`scripts/check_openapi.py`), formula-injection-safe customer CSV export (`GET /api/v1/datasets/{id}/export/customers.csv`), and TTL summary caching.
- Added Action Center What-If Win-Back Simulator, Email Tool CSV export, Top Product insights, auto-retrain cadence settings, and Workspace Team Sharing.
