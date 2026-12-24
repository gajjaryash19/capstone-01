# 6. Modules of the System

## 6.1 Module Overview

| ID | Module | Location | Primary Responsibility |
|---|---|---|---|
| M1 | **Health & System Metadata** | `backend/app/api/routes/health.py`, `system.py` | Liveness, optional database readiness check, and service version metadata |
| M2 | **Authentication & Tenant Isolation** | `backend/app/core/auth.py`, `api/deps.py`, `db/rls.py` | Supabase JWT verification (JWKS/HS256), verified-email extraction, and PostgreSQL RLS session binding |
| M3 | **Dashboard Summary & Action Center** | `backend/app/api/routes/summary.py`, `services/summary_service.py`, `insights.py` | Portfolio KPIs, cohort value share, segment health, drift summary, top products, and outreach action queues |
| M4 | **Customer Intelligence & Exports** | `backend/app/api/routes/customers.py`, `services/customer_service.py` | Paginated search/sort/filter customer directory, individual profile detail, forecast drivers, and formula-safe CSV export |
| M5 | **Dataset, Workspace Sharing & Audit** | `backend/app/api/routes/datasets.py`, `services/dataset_service.py`, `audit_service.py` | Dataset registry, metadata updates, retrain scheduling, team member invites, audit logs, and cascading deletion |
| M6 | **CSV Upload, Validation & Async Worker** | `backend/app/api/routes/uploads.py`, `services/csv_upload_service.py`, `worker.py` | CSV preview, remembered mapping presets, validation reports, rate-limited async training queue, cancel/retry, and drift |
| M7 | **Model Evaluation & Run Provenance** | `backend/app/api/routes/model_evaluation.py`, `services/evaluation_service.py`, `model_artifact_service.py` | Validation/test split metrics, baseline comparisons, diagnostics (Gains/Lift, bootstrap), and run artifact provenance |
| M8 | **RFM Segmentation & Scoring** | `clv_core/segmentation.py`, `backend/app/services/segmentation.py`, `cli/score_segments.py` | Deterministic 6-tier RFM cohort assignment and rule-based `churn_risk`, `churn_probability`, and `p_active` scoring |
| M9 | **Machine Learning & Offline Pipeline** | `clv_core/`, `ml/src/`, `backend/app/ml/clv_trainer.py`, `services/importer.py` | Transaction cleaning, leakage-free RFM snapshots, `RandomForestRegressor` training, benchmarks, offline UCI exports, and atomic DB import |
| M10 | **Web Presentation Client** | `frontend/web/src/` | React 19 public homepage, auth stage, protected `/app/*` workspace, charts, accessibility, and light/dark themes |

## 6.2 API Conventions

- **Specification:** The full OpenAPI 3.1 contract generated from live FastAPI routes is available in [`openapi.yaml`](../api/openapi.yaml) and [`openapi.json`](../api/openapi.json) (24 unique API paths).
- **Base URL:** Mounted at `/api/v1` (all routes are also mounted at root `/` with `include_in_schema=False` for client compatibility).
- **Authentication:** Protected endpoints require `Authorization: Bearer <supabase-jwt>`. Public endpoints are `/`, `/health`, and `/system`.
- **Dataset scoping:** Analytics endpoints (`/summary`, `/customers`, `/customers/{customer_id}`, `/model/evaluation`, `/model/runs`, `/actions`) accept an optional `datasetId` query parameter. When omitted, the backend resolves the caller's active/latest dataset or falls back to the read-only `system` demo dataset.
- **Pagination:** Customer listing uses 1-based `page` (default `1`) and `pageSize` (default `10`, max `100`).
- **Signed monetary rule:** All monetary amounts preserve sign (returns and credit notes can be negative) and use exact decimal/numeric columns. Absent optional fields remain `null`.
- **Correlation header:** Every HTTP response includes `X-Request-ID` (validated against `^[A-Za-z0-9._\-]{1,64}$` or generated server-side).
- **Standard error format:**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "field": "body.currency",
    "requestId": "4f8b2c1a9d0e3f12"
  }
}
```

## 6.3 Health & System Metadata Module (M1)

- **Purpose:** Support container/orchestrator health checks and expose basic API version metadata without leaking secrets.
- **Users:** Infrastructure probes, evaluators, frontend startup checks.
- **Tables used:** None (`?detailed=true` executes `SELECT 1`).

| Method | Path (`/api/v1`) | Description | Access |
|---|---|---|---|
| `GET` | `/health` | Basic liveness (`?detailed=true` verifies PostgreSQL connectivity) | Public |
| `GET` | `/system` | Service name, version (`0.1.0`), and status | Public |

## 6.4 Authentication & Tenant Isolation Module (M2)

- **Purpose:** Verify Supabase-issued JWTs and bind tenant identity into every SQLAlchemy/PostgreSQL session for Row-Level Security.
- **Key functions:** `get_current_user()`, `reset_jwks_cache()`, `get_tenant_db()`, `set_rls_owner(db, owner_id, verified_email)`.
- **Security details:** Supports `ES256`/`RS256` via cached JWKS (`PyJWKClient`) with optional `HS256` fallback (`SUPABASE_JWT_SECRET`). Clock-skew offset correction uses the IdP response `Date` header (60 s leeway). Anonymous users and unverified emails fail closed for shared-workspace access (see section 7.5 and section 11.4).

## 6.5 Dashboard Summary & Action Center Module (M3)

- **Purpose:** Aggregate cohort KPIs, tier distribution, segment health, rule-based actionable insights, model metadata, drift summary, top products, and prioritized outreach lists.
- **Users:** Workspace Owner, Shared Editor, Shared Viewer.
- **Tables used:** `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`, `datasets`.
- **Key functions:** `build_dashboard_summary()` (TTL cached via `backend/app/core/cache.py`, default 30 s), `generate_action_center()`.

| Method | Path (`/api/v1`) | Description | Access |
|---|---|---|---|
| `GET` | `/summary` | Portfolio KPIs, cohort shares, segment health, insights, drift, and model metadata | Authenticated (read) |
| `GET` | `/dashboard/summary` | Compatibility alias of `/summary` | Authenticated (read) |
| `GET` | `/actions` | Prioritized queues: `bestGoingQuiet`, `likelyToBuySoon`, `sleepingCustomers` | Authenticated (read) |

## 6.6 Customer Intelligence & Exports Module (M4)

- **Purpose:** Serve filterable, sortable, paginated customer lists, individual RFM/prediction detail views with feature-driver explanations, and formula-injection-safe CSV exports.
- **Users:** Workspace Owner, Shared Editor, Shared Viewer.
- **Tables used:** `customers`, `customer_metrics`, `predictions`, `model_runs`.
- **Key functions:** `list_customers()`, `get_customer_detail()`, `export_dataset_customers_csv()`, `sanitize_csv_cell()`.

| Method | Path (`/api/v1`) | Description | Access |
|---|---|---|---|
| `GET` | `/customers` | Paginated list supporting `q`, `segment`, `churnRisk`, `country`, `sort`, `dir`, `page`, `pageSize`, `datasetId` | Authenticated (read) |
| `GET` | `/customers/{customer_id}` | Customer summary, latest RFM metrics, 90-day prediction, drivers, and `insufficientHistory` flag | Authenticated (read) |
| `GET` | `/datasets/{dataset_id}/export/customers.csv` | Stream formula-sanitized CSV export of customers, RFM metrics, and forecasts | Authenticated (read) |

### Example Request & Response: `GET /api/v1/customers/{customer_id}`

```bash
curl -H "Authorization: Bearer <jwt>" \
  "http://localhost:8000/api/v1/customers/18102"
```

```json
{
  "id": "18102",
  "name": null,
  "email": null,
  "company": null,
  "country": "United Kingdom",
  "segment": "Champions",
  "status": null,
  "predictedClv": 67179.53,
  "historicalRevenue": 578408.64,
  "totalOrders": 145,
  "averageOrderValue": 4006.81,
  "lastPurchaseDate": "2011-12-09",
  "joinedDate": "2009-12-01",
  "churnRisk": "low",
  "churnProbability": 0.05,
  "insufficientHistory": false,
  "rfm": {
    "frequency": 145,
    "recencyDays": 0,
    "monetaryValue": 4006.81,
    "historicalRevenue": 578408.64,
    "snapshotDate": "2011-12-10",
    "pActive": 0.95
  },
  "prediction": {
    "modelRunId": "m2-rf-v1_m2-cleaning-policy-proposed-v1_2011-12-10",
    "modelVersion": "m2-rf-v1",
    "predicted90dRevenue": 67179.53,
    "predictedOrders": null,
    "confidenceLow": null,
    "confidenceHigh": null,
    "drivers": [],
    "insufficientHistory": false,
    "cutoffDate": "2011-12-10",
    "horizonDays": 90,
    "generatedAt": "2026-12-20T10:24:50Z"
  }
}
```

## 6.7 Dataset, Workspace Sharing & Audit Module (M5)

- **Purpose:** Manage dataset registry, editable metadata (name, currency, horizon, retrain schedule), team collaborator invitations (`viewer` or `editor`), tenant audit logs, and destructive deletion of a dataset or entire workspace.
- **Tables used:** `workspaces`, `datasets`, `workspace_members`, `audit_logs`, plus cascading deletes on dependent tables.

| Method | Path (`/api/v1`) | Description | Access |
|---|---|---|---|
| `GET` | `/datasets` | List demo, owned, and shared datasets plus active dataset ID | Authenticated (read) |
| `PATCH` | `/datasets/{dataset_id}` | Update `name`, `currency`, `horizonDays` (30–365), or `retrainSchedule` (`manual`/`weekly`/`monthly`) | Owner or Shared Editor |
| `DELETE` | `/datasets/{dataset_id}` | Permanently delete a user-owned dataset and scoped rows (`204 No Content`) | Owner only |
| `DELETE` | `/workspace` | Permanently delete entire user workspace, datasets, uploads, presets, and members | Owner only |
| `GET` | `/workspace/members` | List invited/active collaborators | Owner only |
| `POST` | `/workspace/members` | Invite collaborator by email with role `viewer` or `editor` (`201 Created`) | Owner only |
| `DELETE` | `/workspace/members/{member_id}` | Remove collaborator (`204 No Content`) | Owner only |
| `GET` | `/audit-logs` | List recent dataset upload, update, and deletion events | Owner only |

## 6.8 CSV Upload, Validation & Async Worker Module (M6)

- **Purpose:** Provide self-service store CSV/TSV ingestion with header auto-detection, remembered `column_mapping_presets`, pre-flight formatting checks, rate limiting, and background ML training via PostgreSQL-backed `upload_jobs`.
- **Limits:** Up to `26,000,000` characters in request body (UI enforces 20 MB / 250,000 rows); sliding-window limits default to `30` previews/min and `5` analyzes/min, max `2` concurrent jobs per user.
- **Tables used:** `upload_jobs`, `validation_reports`, `column_mapping_presets`, `datasets`, `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`, `audit_logs`.
- **Key worker flow:** `worker.py` claims queued jobs with `SELECT ... FOR UPDATE SKIP LOCKED`, updates `worker_id` and `heartbeat_at`, checks `cancel_requested`, trains via `clv_core/`, saves `.joblib` artifacts, computes drift (`drift_service.py`), and handles scheduled retrains via `enqueue_due_retrain_jobs()`.

| Method | Path (`/api/v1`) | Description | Access |
|---|---|---|---|
| `POST` | `/uploads/preview` | Inspect columns, suggest mapping, recall saved preset, return 5-row date/amount check & validation verdict | Authenticated |
| `POST` | `/uploads/analyze` | Enqueue CSV cleaning, training, RFM scoring, and persistence (`202 Accepted`) | Authenticated |
| `GET` | `/uploads` | List recent upload jobs with attached validation reports | Owner only |
| `GET` | `/uploads/{job_id}` | Poll stage (`queued`, `validating`, `cleaning`, `features`, `training`, `evaluating`, `saving`, `completed`/`failed`/`cancelled`) | Owner only |
| `POST` | `/uploads/{job_id}/cancel` | Request cancellation of a queued or processing job | Owner only |
| `POST` | `/uploads/{job_id}/retry` | Re-queue a failed or cancelled job using its stored CSV payload | Owner only |

### Example Request & Response: `POST /api/v1/uploads/analyze`

```json
// Request
{
  "filename": "store_orders_2025.csv",
  "datasetName": "Spring Store Orders",
  "csvText": "customer_id,order_date,amount,country\nC-101,2025-01-10,120.50,UK\n...",
  "mapping": {
    "customerId": "customer_id",
    "invoiceDate": "order_date",
    "amountMode": "line_total",
    "amountColumn": "amount",
    "countryColumn": "country"
  },
  "currency": "GBP",
  "horizonDays": 90,
  "dateFormat": "auto",
  "decimalSeparator": "."
}
```

```json
// Response (202 Accepted)
{
  "jobId": "job_8e4f12a0b3",
  "datasetId": "csv_8e4f12a0",
  "filename": "store_orders_2025.csv",
  "status": "queued",
  "stage": "queued",
  "currency": "GBP",
  "horizonDays": 90,
  "canRetry": false,
  "canCancel": true,
  "createdAt": "2026-12-20T10:30:00Z"
}
```

## 6.9 Model Evaluation & Run Provenance Module (M7)

- **Purpose:** Expose chronological split metrics (`validation`, `test`), model-vs-baseline comparisons, diagnostics (Gains/Lift, Spearman rank, bootstrap intervals, 80% interval coverage, classifier check), and historical model-run artifacts with SHA-256 hashes.
- **Tables used:** `model_runs`, `evaluation_metrics`.

| Method | Path (`/api/v1`) | Description | Access |
|---|---|---|---|
| `GET` | `/model/evaluation` | Latest split metrics, baseline deltas, diagnostics, and limitations | Authenticated (read) |
| `GET` | `/model-evaluation` | Compatibility alias of `/model/evaluation` | Authenticated (read) |
| `GET` | `/model/runs` | Saved run history with `seed`, `dataHash`, `artifactHash`, and `artifactSizeBytes` | Authenticated (read) |

## 6.10 Machine Learning Module (`clv_core/` & `ml/`)

### 6.10.1 Overview

Vyora trains and evaluates a supervised regression model (`RandomForestRegressor`) that forecasts each eligible customer's **signed net revenue** in the next `horizon_days` (default `90`). Offline research lives in `ml/`; shared cleaning, feature engineering, modeling, and RFM rules live in `clv_core/`; online serving/retraining executes through `backend/app/ml/clv_trainer.py` and `backend/app/worker.py`.

### 6.10.2 Dataset

- **Primary benchmark dataset:** *Online Retail II* — Daqing Chen (2012), UCI Machine Learning Repository, DOI `10.24432/C5CG6D`, licensed **CC BY 4.0**. Currency: GBP.
- **Raw size:** `1,067,371` invoice lines across two worksheets (`Year 2009-2010`: `525,461`; `Year 2010-2011`: `541,910`), covering `2009-12-01` to `2011-12-09`.
- **Preprocessing (`m1-cleaning-policy-approved-v1` in `clv_core/cleaning.py` and `docs/data/data_quality_report.md`):**
  - Missing `Customer ID`: `243,007` rows (`22.77%`) excluded (cannot assign without inventing IDs).
  - Cancellation invoices (prefix `C`): `19,494` rows (`-1,527,415.00 GBP`) **retained** with non-positive signed line revenue; excluded from order-frequency counts.
  - Positive sign on cancellation invoice: `1` row normalized to negative (`-373.57 GBP`).
  - Unit price `<= 0`: `6,207` rows excluded (5 negative, 6,202 zero).
  - Non-product stock codes (`POST`, `D`, `DOT`, `M`, `BANK CHARGES`, `AMAZONFEE`, etc.): `5,830` rows excluded.
  - Cross-sheet exact duplicates: `22,202` rows excluded (`376,266.82 GBP`); within-sheet exact duplicates (`12,133` rows) retained in primary policy and tested in sensitivity runs.
  - **Resulting clean rows:** `806,150` lines (`16,413,152.96 GBP`) across `5,875` unique customers and `43,876` invoices.
- **Feature set (11 features computed strictly `< cutoff`):** `recency_days`, `tenure_days`, `frequency`, `net_revenue`, `sales_revenue`, `return_revenue`, `avg_order_value`, `rev_last_90d`, `rev_last_180d`, `orders_last_90d`, `orders_last_180d`.
- **Target balance / zero-spend share:** `66.28%` of validation customers and `56.10%` of test customers have **zero** net revenue in the 90-day target window. Signed negative targets occur from returns and are never clipped.
- **Privacy:** UCI contains anonymized numeric IDs and country strings only (no PII).

### 6.10.3 Model Choice and Justification

- **Production model:** `sklearn.ensemble.RandomForestRegressor` (`200` trees, `min_samples_leaf=5`, fixed `random_state=42`). Chosen because it captures non-linear interactions between recency, frequency, trailing windows, and returns on zero-inflated tabular data, produces native feature importances, runs fast on CPU, and requires no external GPU infrastructure. In the live `clv_core` pipeline, `out_of_time_rf` selects the best validation-MAE candidate across `RandomForestRegressor`, `GradientBoostingRegressor`, and `BGNBD_GammaGamma` and attaches split-conformal 80% prediction intervals (`single_split_rf` falls back to tree quantiles).
- **Baselines & alternatives implemented:**
  - `baseline_prev90` — repeats trailing 90-day signed net revenue.
  - `baseline_rate` — extrapolates lifetime daily revenue rate × 90.
  - `baseline_zero` — predicts `0` for every customer.
  - `LinearRidgeBaseline` — standardized Ridge regression (`clv_core/models.py`).
  - `BGNBD_GammaGamma` — classic probabilistic Buy-Till-You-Die benchmark (`clv_core/models.py`).
  - Offline candidates in `ml/src/modeling.py`: `GradientBoostingRegressor` and exploratory `TwoStepBuySpend`.
- **Rule-based RFM scoring (`clv_core/segmentation.py`):** Separate from the trained regressor. Computes deterministic `p_active = clamp(0.05, 0.95, 1/(1+(recency/120)^1.5) + min(0.15, 0.03*(freq-1)) - (0.08 if rev<=0 else 0))`, `churn_probability = 1 - p_active`, `churn_risk` (`high >= 0.65`, `moderate >= 0.35`, else `low`), and 6 segments (`Champions`, `Loyal`, `Promising`, `At Risk`, `Needs Attention`, `Dormant`).

### 6.10.4 Training Setup

- **Chronological splits (zero random row splits, zero target overlap):**
  - **Train:** cutoffs `2010-09-01`, `2010-12-01`, `2011-03-01` (`n = 12,050` customer-cutoff rows; last target ends `2011-05-30`).
  - **Validation:** cutoff `2011-06-01` (`n = 4,908`; target ends `2011-08-30`).
  - **Final test:** cutoff `2011-09-09` (`n = 5,253`; target ends `2011-12-08`).
  - **Dashboard forecast:** cutoff `2011-12-10` (`n = 5,852`; unobserved future 90 days).
  - **Rolling-origin check (`ml/src/config.py`):** `2011-03-01`, `2011-06-01`, `2011-09-09`.
- **Retraining commands:** `python ml/src/rerun_local.py --input path/to/online_retail_II.xlsx` (offline UCI) or `POST /api/v1/uploads/analyze` (live user CSV).

### 6.10.5 Evaluation

> **Note:** The checked-in UCI exports in `ml/data/exports/` come from the verified **`m2-rf-v2`** run (`2026-12-22`, see `docs/data/model_evaluation_report.md` and `ml/data/exports/model_run.json`).

#### Model comparison (UCI Online Retail II, GBP)

| Split | Model | Customers | Zero-spend share | MAE (GBP) | RMSE (GBP) | Bias (GBP) |
|---|---|---:|---:|---:|---:|---:|
| Validation | **RandomForestRegressor** | 4,908 | 0.6628 | 273.22 | 1,035.72 | -4.19 |
| Validation | `GradientBoostingRegressor` | 4,908 | 0.6628 | **258.70** | 1,244.98 | -82.67 |
| Validation | `TwoStepBuySpend` | 4,908 | 0.6628 | 275.28 | 1,242.47 | -40.76 |
| Validation | `baseline_prev90` | 4,908 | 0.6628 | 266.28 | 1,119.26 | -3.68 |
| Validation | `baseline_rate` | 4,908 | 0.6628 | 353.25 | **955.09** | +184.78 |
| Validation | `baseline_zero` | 4,908 | 0.6628 | 332.08 | 2,046.17 | -331.26 |
| Test | **RandomForestRegressor** | 5,253 | 0.5610 | 386.99 | 1,960.91 | -168.50 |
| Test | `GradientBoostingRegressor` | 5,253 | 0.5610 | **381.44** | 1,944.71 | -238.82 |
| Test | `TwoStepBuySpend` | 5,253 | 0.5610 | 383.28 | 1,962.64 | -203.79 |
| Test | `baseline_prev90` | 5,253 | 0.5610 | 404.94 | 2,070.37 | -181.24 |
| Test | `baseline_rate` | 5,253 | 0.5610 | 414.07 | **1,885.14** | -35.35 |
| Test | `baseline_zero` | 5,253 | 0.5610 | 517.95 | 3,119.51 | -516.89 |

#### Top feature importances (`ml/data/exports/feature_importance.csv`)

`rev_last_180d` (`0.5119`), `net_revenue` (`0.1866`), `sales_revenue` (`0.0984`), `rev_last_90d` (`0.0751`), `avg_order_value` (`0.0529`), `tenure_days` (`0.0227`), `recency_days` (`0.0167`), `orders_last_90d` (`0.0109`), `return_revenue` (`0.0099`), `orders_last_180d` (`0.0096`), `frequency` (`0.0053`).

#### Error analysis (where the model fails)

- **No single universal winner:** On Validation, `baseline_prev90` achieved lower MAE (`265.75` vs `272.59`), and on both Validation and Test `baseline_rate` achieved lower RMSE (`954.17` / `1,884.69` vs `1,043.69` / `1,935.87`) due to extreme high-spend outlier accounts.
- **High-activity tail error (`model_evaluation_segments.csv`):** On Test, `RandomForestRegressor` MAE is `954.24 GBP` (RMSE `4,252.07`, bias `-457.23`) for `0-30d` recency (`n=949`) and `743.78 GBP` for `5+` orders (`n=1,781`), compared to `150.46 GBP` for `>180d` recency (`n=2,478`) and `130.89 GBP` for 1-order buyers (`n=1,576`).
- **Dormant / single-order shrinkage:** On Validation `>180d` recency, `baseline_zero` (`57.07 GBP`) beats RF (`118.32 GBP`), showing RF slightly over-predicts small positive spend for quiet buyers.
- **Synthetic cross-business validation (`ml/src/validate_second_dataset.py`):** On the 120-customer EUR B2B synthetic test (`seed=109`), RF MAE = `97.42 EUR` vs `BGNBD_GammaGamma` `135.19`, `baseline_prev90` `136.83`, `LinearRidgeBaseline` `146.84`, `baseline_rate` `158.24`, `baseline_zero` `468.05`; Spearman rank = `0.9414`; 80% interval coverage = `85.0%`.

### 6.10.6 Reproducibility

- Fixed `RANDOM_STATE = 42` in `clv_core/config.py`.
- Pinned dependency versions in `backend/requirements.txt` and bounded ranges in `ml/requirements.txt`.
- Every model run records `seed`, `data_hash` (SHA-256), `policy_version`, `policy_status`, `code_commit` (offline runs), and `.joblib` `artifact_hash` / `artifact_size_bytes`.
- Automated tests in `ml/tests/` validate leakage prevention, cutoff boundaries, zero-spend retention, signed returns, and rounding precision.

### 6.10.7 Integration

Offline exports in `ml/data/exports/` are atomically imported by `python -m backend.app.cli.seed` (`PipelineImporter`, idempotent for exact repeats and rejecting mutated overwrites of existing `model_run_id`s). Live user CSV uploads execute the identical `clv_core/` functions inside `backend/app/worker.py`, persisting results straight into PostgreSQL and saving `.joblib` artifacts to `MODEL_ARTIFACTS_DIR`.

---

**Navigation:** [← Previous: 5. Feasibility Study](05-FEASIBILITY-STUDY.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 7. Features of the System →](07-FEATURES-OF-THE-SYSTEM.md)
