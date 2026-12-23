# Changelog

## Unreleased

- Added an [offline presentation and sample recording](docs/demo/DEMO_AND_VIVA_GUIDE.md) with UCI and simulated grocery results.
- Fixed Playwright sign-in and API mocks when the preview uses a custom port.
- Verified worker publication, workspace switching and deletion in Compose. Correlated route logs with response request IDs.
- Deferred desktop effects on mobile and cancelled pending transitions on unmount.

- Added pre-validation rolling forecasts, independent CSV evaluation and qualified metric matching.
- Added owner-only campaign exports from mapped contacts and dataset-specific lookup caching.
- Retire superseded successful job CSV copies when a replacement is published.

## 1.0.0 candidate notes from 2026-12-18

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
