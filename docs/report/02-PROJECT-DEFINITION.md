# 2. Project Definition

## 2.1 Problem Statement

Retail and e-commerce teams need to know which existing customers are most likely to generate revenue over the next 90 days, which high-value buyers are going quiet, and how reliable those estimates actually are. Existing ad-hoc spreadsheet workflows and black-box SaaS dashboards frequently suffer from four problems:

1. **Distorted financial accounting:** Cancellations, credit notes, and negative-quantity returns are dropped or clipped to zero, inflating historical and forecast revenue totals.
2. **Data leakage and unbenchmarked ML claims:** Random train/test row splits mix future purchases into training features, and models are reported with misleading single "accuracy" percentages without comparing against simple naive baselines.
3. **Research-to-production drift:** Offline notebooks use cleaning and feature rules that diverge from the live web application processing uploaded customer CSVs.
4. **Weak multi-tenant isolation and opaque failures:** Uploaded merchant transaction files risk cross-tenant leakage if authorization relies only on application filters, while missing optional columns or empty databases trigger broken charts or fabricated placeholder values.

Vyora solves these problems with a unified, leakage-free, PostgreSQL RLS-secured web platform sharing a single `clv_core/` analytics engine across offline research and live CSV ingestion.

## 2.2 Objectives

The project objectives are numbered below and evaluated against the final implementation in section 14.2:

1. **O1 — Signed Net-Revenue Integrity:** Preserve cancellations and returns as signed line revenue across cleaning, database persistence (`NUMERIC(12–14, 2)`), API contracts, and UI displays without silently clipping negative amounts.
2. **O2 — Leakage-Free 90-Day Revenue Forecasting:** Engineer RFM and trailing-window features strictly before each chronological cutoff and evaluate `RandomForestRegressor` against naive (`baseline_prev90`, `baseline_rate`, `baseline_zero`), linear (`LinearRidgeBaseline`), and probabilistic (`BGNBD_GammaGamma`) benchmarks on out-of-time splits.
3. **O3 — Unified Analytics Core:** Centralize cleaning, feature engineering, modeling, diagnostics, and deterministic rule-based RFM segmentation inside `clv_core/` so offline UCI batch exports (`ml/`) and live CSV uploads (`backend/`) execute identical logic.
4. **O4 — Self-Service CSV Ingestion & Async Training:** Allow authenticated owners to upload `.csv`/`.tsv` order files (up to 20 MB / 250,000 rows), map columns with remembered header presets, validate date/decimal/currency formatting before training, and track/cancel/retry background training jobs.
5. **O5 — Multi-Tenant Security & Verified-Email Sharing:** Isolate every tenant table by `owner_id` using both SQLAlchemy filters and PostgreSQL Row-Level Security policies, authenticate API calls via Supabase JWKS JWT verification, and support verified-email `viewer`/`editor` workspace collaboration.
6. **O6 — Transparent Diagnostics, Exports & Action Queues:** Surface model provenance (`seed`, `data_hash`, artifact SHA-256), split errors, Gains/Lift curves, bootstrap intervals, drift summaries, formula-safe CSV exports, and plain-language retention action queues (`Best going quiet`, `Likely to buy soon`, `Sleeping`).
7. **O7 — Accessible, Production-Ready Web Client:** Deliver a responsive React 19 interface with dark/light theme support, keyboard navigation, reduced-motion support, explicit empty/error states, strict bundle-size budgets, and automated unit, integration, contract, and E2E verification.
8. **O8 — Reproducible Setup & Deployment:** Provide containerized local orchestration (`docker-compose.yml`), Alembic schema migrations, environment templates without secrets, CI quality gates, OpenAPI snapshots (`docs/api/openapi.yaml` and `docs/api/openapi.json`), and complete capstone documentation.

## 2.3 Scope

### In Scope

- Historical customer analytics, signed net-revenue tracking, and fixed-horizon (default 90-day; configurable 30–365 day for uploads) revenue forecasting.
- Offline benchmark pipeline (`ml/`) on the public UCI Online Retail II workbook (CC BY 4.0) with committed small baseline JSON/CSV exports in `ml/data/exports/`.
- Live CSV/TSV upload, pre-flight validation, remembered column-mapping presets, asynchronous background worker training, cancellation, retry, drift detection, and scheduled retraining (`manual`, `weekly`, `monthly`).
- Deterministic rule-based RFM segmentation (`Champions`, `Loyal`, `Promising`, `At Risk`, `Needs Attention`, `Dormant`) and heuristic `churn_risk` / `p_active` indicators.
- Multi-tenant authentication via Supabase Auth (email/password and Google OAuth), PostgreSQL RLS isolation, audit logging, dataset CRUD, team member invites, and full workspace deletion.
- Responsive web client (`frontend/web/`) with automated tests, accessibility checks, and bundle budgets.

### Out of Scope

- Predicting **lifetime profit** or gross margin (no product cost or acquisition cost data is ingested).
- Estimating **causal campaign uplift** or recommending automated discounts, pricing, credit, or eligibility decisions.
- Forecasting **cold-start customers** who have zero qualifying non-cancellation orders prior to a cutoff.
- Native mobile applications (`frontend/mobile/` is intentionally omitted; the web client is responsive).
- Real-time e-commerce store connectors (Shopify/WooCommerce webhooks), multi-currency FX conversion across mixed-currency files, and billing/subscription payments.
- Committing raw UCI Excel workbooks or fitted `.joblib` model binaries to Git.

## 2.4 Assumptions and Constraints

- **Database constraint:** PostgreSQL 16+ is required across development, CI, and production (`DATABASE_URL`); SQLite fallback is explicitly prohibited to prevent dialect drift and enable Row-Level Security.
- **Data availability constraint:** Only public UCI data or synthetic fixtures are committed to the repository; the full `online_retail_II.xlsx` workbook (~45 MB+) stays outside Git and must be supplied locally to rerun `ml/src/rerun_local.py`.
- **Identity constraint:** Customers are identified solely by source `customer_id`; rows missing a customer ID are excluded from customer modeling and audited separately. No synthetic names, emails, or IDs are invented.
- **Forecast assumption:** Past transactional cadence and signed net revenue provide useful signal for near-term revenue, while seasonality (for example the Sep–Dec 2011 retail peak in UCI Online Retail II) can bias single-window estimates.
- **Team sharing constraint:** Collaborator access via `workspace_members` requires a verified top-level `email_verified: true` claim on the Supabase JWT (see section 4.4 and `docs/guides/SUPABASE_AUTH_SETUP.md`).
- **Repository governance:** The capstone report PDF is compiled directly from `docs/report/01-INTRODUCTION.md` through `docs/report/14-CONCLUSION-AND-FUTURE-SCOPE.md` on the `main` branch.

## 2.5 Deliverables

| Deliverable | Location | Description |
|---|---|---|
| Web application | `frontend/web/` | React 19 + TypeScript + Vite 8 client with unit, E2E, and Lighthouse configs |
| Backend API & worker | `backend/` | FastAPI service, Alembic migrations (`0001`–`0009`), CLIs, worker, and pytest suite |
| Shared analytics core | `clv_core/` | Reusable cleaning, RFM feature, ML modeling, and segmentation package |
| Offline ML pipeline | `ml/` | UCI cleaning/modeling scripts, synthetic second-dataset validator, tests, and small baseline exports |
| Container & CI tooling | `docker-compose.yml`, `.github/workflows/ci.yml`, `scripts/` | Local multi-container stack, GitHub Actions gates, secret/OpenAPI/bundle/smoke checks |
| API specification | `docs/api/openapi.yaml`, `docs/api/openapi.json` | Machine-readable OpenAPI 3.1 contract generated from live FastAPI routes |
| Capstone documentation | `docs/report/01-*.md` – `docs/report/14-*.md` | 14 structured report sections with PNG diagrams (`docs/diagrams/`) and UI captures (`docs/screens/`) |
| Signed approval certificate | `docs/Certificate.pdf` | Provided by the project guide after final approval (not fabricated in repository) |

---

**Navigation:** [← Previous: 1. Introduction](01-INTRODUCTION.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 3. Project Profile →](03-PROJECT-PROFILE.md)
