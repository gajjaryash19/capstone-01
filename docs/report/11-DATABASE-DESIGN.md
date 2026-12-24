# 11. Database Design

## 11.1 Choice of Database

Vyora uses **PostgreSQL 16+** exclusively across local development, CI, Docker Compose, and production (managed Supabase PostgreSQL). SQLite fallback is intentionally prohibited (`backend/app/core/config.py` rejects non-PostgreSQL URLs on startup).

PostgreSQL was selected because it provides:

1. **Exact decimal arithmetic (`NUMERIC(12–14, 2)` and `NUMERIC(5, 4)`):** Avoids floating-point rounding drift on signed net-revenue ledgers and probability scores.
2. **Native Row-Level Security (RLS):** Database-enforced tenant isolation across all 12 application tables via `vyora_current_owner_id()`, `vyora_current_verified_email()`, `vyora_can_read_owner()`, and `vyora_can_edit_owner()`.
3. **Atomic job queues (`SELECT ... FOR UPDATE SKIP LOCKED`):** Powers `backend/app/worker.py` without introducing Redis or RabbitMQ.
4. **Composite keys and partial/expression indexes:** Supports `(owner_id, dataset_id, customer_id)` scoping and case-insensitive country lookup (`lower(country)`).
5. **Test-production parity:** Automated tests execute against isolated temporary PostgreSQL schemas, eliminating dialect mismatches.

Schema evolution is managed with **Alembic** (`backend/migrations/versions/`): `0001_initial_schema` → `0002_model_run_provenance` → `0003_upload_jobs` → `0004_per_user_isolation` → `0005_performance_indexes` → `0006_schema_v2_datasets` → `0007_rls_audit_and_mappings` → `0008_worker_models_and_ml_upgrades` → `0009_workspace_sharing_rls`.

## 11.2 Entity-Relationship Diagram

![Entity-Relationship Diagram](../diagrams/er-diagram.png)

*Figure 11.1: Complete ER diagram covering all 12 PostgreSQL tables grouped by Row-Level Security policy scope (demo-readable/shareable vs private tenant tables).*

## 11.3 Data Dictionary

### 11.3.1 `workspaces`

Logical workspace container grouping datasets owned by a user or the read-only `system` demo.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `VARCHAR(64)` | `PRIMARY KEY`, `NOT NULL` | Workspace identifier |
| `owner_id` | `VARCHAR(64)` | `UNIQUE`, `NOT NULL`, default `'system'` | Supabase user `sub` or `'system'` |
| `name` | `VARCHAR(120)` | `NOT NULL`, default `'Default Workspace'` | Display name of workspace |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Row creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Last modification timestamp |

### 11.3.2 `workspace_members`

Invited or active team collaborators granted read (`viewer`) or metadata-edit (`editor`) access to an owner's workspace.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `VARCHAR(64)` | `PRIMARY KEY`, `NOT NULL` | Membership record ID |
| `owner_id` | `VARCHAR(64)` | `NOT NULL`, default `'system'` | Workspace owner ID |
| `workspace_id` | `VARCHAR(64)` | `FK → workspaces.id (ON DELETE CASCADE)`, `NOT NULL` | Parent workspace |
| `member_email` | `VARCHAR(255)` | `NOT NULL`, `UQ(workspace_id, member_email)` | Invited collaborator email |
| `member_user_id` | `VARCHAR(64)` | `NULL` | Resolved Supabase user ID if known |
| `role` | `VARCHAR(32)` | `NOT NULL`, default `'editor'` | `'viewer'` or `'editor'` |
| `status` | `VARCHAR(32)` | `NOT NULL`, default `'invited'` | `'invited'` or `'active'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Invitation timestamp |

### 11.3.3 `datasets`

Registry of uploaded and baseline datasets scoped by `(owner_id, dataset_id)`.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `owner_id` | `VARCHAR(64)` | `PK (1/2)`, `NOT NULL`, default `'system'` | Dataset owner |
| `dataset_id` | `VARCHAR(64)` | `PK (2/2)`, `NOT NULL`, default `'default'` | Dataset identifier |
| `workspace_id` | `VARCHAR(64)` | `FK → workspaces.id (ON DELETE CASCADE)`, `NOT NULL` | Parent workspace |
| `name` | `VARCHAR(255)` | `NOT NULL` | Editable display name |
| `source_filename` | `VARCHAR(255)` | `NULL` | Original uploaded filename |
| `currency` | `VARCHAR(3)` | `NOT NULL`, default `'GBP'` | ISO 4217 currency code |
| `horizon_days` | `INTEGER` | `NOT NULL`, default `90` | Forecast window in days |
| `date_min` | `DATE` | `NULL` | Earliest transaction date observed |
| `date_max` | `DATE` | `NULL` | Latest transaction date observed |
| `status` | `VARCHAR(32)` | `NOT NULL`, default `'ready'` | Dataset status |
| `retrain_schedule` | `VARCHAR(16)` | `NOT NULL`, default `'manual'` | `'manual'`, `'weekly'`, or `'monthly'` |
| `next_retrain_at` | `TIMESTAMPTZ` | `NULL` | Next scheduled retrain timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Update timestamp |

### 11.3.4 `customers`

Identified buyer records scoped to `(owner_id, dataset_id, customer_id)`. Unassigned rows without source IDs are never inserted.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `owner_id` | `VARCHAR(64)` | `PK (1/3)`, `NOT NULL`, default `'system'` | Tenant owner ID |
| `dataset_id` | `VARCHAR(64)` | `PK (2/3)`, `NOT NULL`, default `'default'` | Dataset ID |
| `customer_id` | `VARCHAR(64)` | `PK (3/3)`, `NOT NULL` | Source customer identifier |
| `country` | `VARCHAR(100)` | `NULL` | Source country (optional) |
| `name` | `VARCHAR(255)` | `NULL` | Source customer name (optional) |
| `email` | `VARCHAR(255)` | `NULL` | Source customer email (optional) |
| `company` | `VARCHAR(255)` | `NULL` | Source company (optional) |
| `status` | `VARCHAR(50)` | `NULL` | Source customer status (nullable, no default) |
| `first_purchase_date` | `DATE` | `NULL` | First qualifying purchase date |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Update timestamp |

### 11.3.5 `customer_metrics`

Historical RFM features, signed net revenue, and rule-based segment/churn scores per customer snapshot date.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | Surrogate key |
| `owner_id` | `VARCHAR(64)` | `FK → customers`, `NOT NULL`, default `'system'` | Tenant owner ID |
| `dataset_id` | `VARCHAR(64)` | `FK → customers`, `NOT NULL`, default `'default'` | Dataset ID |
| `customer_id` | `VARCHAR(64)` | `FK → customers`, `NOT NULL` | Customer ID |
| `snapshot_date` | `DATE` | `NOT NULL`, `UQ(owner, dataset, customer, snapshot_date)` | Snapshot cutoff date |
| `frequency` | `INTEGER` | `NOT NULL`, default `0` | Distinct non-cancellation orders |
| `recency_days` | `INTEGER` | `NOT NULL`, default `0` | Days since last purchase at cutoff |
| `monetary_value` | `NUMERIC(12, 2)` | `NOT NULL`, default `0.00` | Signed average order value |
| `historical_revenue` | `NUMERIC(14, 2)` | `NOT NULL`, default `0.00` | Signed cumulative net revenue |
| `total_orders` | `INTEGER` | `NOT NULL`, default `0` | Total qualifying orders |
| `last_purchase_date` | `DATE` | `NULL` | Date of last qualifying order |
| `segment` | `VARCHAR(50)` | `NULL` | Rule-based RFM tier |
| `churn_risk` | `VARCHAR(20)` | `NULL` | `'low'`, `'moderate'`, or `'high'` |
| `churn_probability` | `NUMERIC(5, 4)` | `NULL` | Heuristic `0.0000`–`1.0000` |
| `p_active` | `NUMERIC(5, 4)` | `NULL` | `1 - churn_probability` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Insert timestamp |

### 11.3.6 `model_runs`

Reproducible provenance metadata for each offline imported or live-trained model run.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `owner_id` | `VARCHAR(64)` | `PK (1/2)`, `NOT NULL`, default `'system'` | Tenant owner ID |
| `model_run_id` | `VARCHAR(64)` | `PK (2/2)`, `NOT NULL` | Stable model run ID |
| `dataset_id` | `VARCHAR(64)` | `NOT NULL`, default `'default'` | Scoped dataset ID |
| `model_name` | `VARCHAR(100)` | `NOT NULL` | E.g. `RandomForestRegressor` |
| `version` | `VARCHAR(50)` | `NOT NULL` | Model version label |
| `cutoff_date` | `DATE` | `NOT NULL` | Forecast cutoff date |
| `horizon_days` | `INTEGER` | `NOT NULL`, default `90` | Forecast horizon |
| `data_source_version` | `VARCHAR(100)` | `NOT NULL`, default `'UCI_Online_Retail_II_v1'` | Source dataset label |
| `policy_version` | `VARCHAR(100)` | `NULL` | Cleaning policy identifier |
| `policy_status` | `VARCHAR(50)` | `NULL` | E.g. `'approved'`, `'user_uploaded'` |
| `currency` | `VARCHAR(3)` | `NOT NULL`, default `'GBP'` | Monetary currency code |
| `training_cohort_size` | `INTEGER` | `NULL` | Training sample count |
| `status` | `VARCHAR(50)` | `NOT NULL`, default `'completed'` | Run status |
| `evaluation_summary` | `TEXT` | `NULL` | JSON summary metrics |
| `seed` | `INTEGER` | `NULL` | Fixed random seed (`42`) |
| `data_hash` | `VARCHAR(64)` | `NULL` | SHA-256 of training input |
| `artifact_path` | `VARCHAR(512)` | `NULL` | Local path to `.joblib` binary |
| `artifact_hash` | `VARCHAR(64)` | `NULL` | SHA-256 of `.joblib` binary |
| `artifact_size_bytes` | `INTEGER` | `NULL` | Size of `.joblib` file in bytes |
| `tuning_summary` | `TEXT` | `NULL` | JSON hyperparameter summary |
| `drift_summary` | `TEXT` | `NULL` | JSON drift diagnostics |
| `diagnostics_json` | `TEXT` | `NULL` | JSON Gains/Lift, bootstrap, rank & calibration diagnostics |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Run timestamp |

### 11.3.7 `predictions`

Forward signed net-revenue forecasts linked to both `customers` and `model_runs`.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | Surrogate key |
| `owner_id` | `VARCHAR(64)` | `FK → customers`, `FK → model_runs`, `NOT NULL` | Tenant owner ID |
| `dataset_id` | `VARCHAR(64)` | `FK → customers`, `NOT NULL`, default `'default'` | Dataset ID |
| `customer_id` | `VARCHAR(64)` | `FK → customers`, `NOT NULL` | Customer ID |
| `model_run_id` | `VARCHAR(64)` | `FK → model_runs`, `NOT NULL` | Producing run ID |
| `predicted_90d_revenue` | `NUMERIC(14, 2)` | `NOT NULL` | Signed forecast revenue (not clipped) |
| `predicted_orders` | `NUMERIC(8, 2)` | `NULL` | Optional order count forecast |
| `confidence_low` | `NUMERIC(14, 2)` | `NULL` | Lower prediction interval bound (when computed) |
| `confidence_high` | `NUMERIC(14, 2)` | `NULL` | Upper prediction interval bound (when computed) |
| `drivers_json` | `TEXT` | `NULL` | JSON per-customer feature driver list |
| `insufficient_history` | `BOOLEAN` | `NOT NULL`, default `false` | True when history is sparse |
| `generated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Forecast timestamp |

### 11.3.8 `evaluation_metrics`

Chronological split evaluation metrics and baseline comparisons per `model_run_id`.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | Surrogate key |
| `owner_id` | `VARCHAR(64)` | `FK → model_runs`, `NOT NULL`, default `'system'` | Tenant owner ID |
| `model_run_id` | `VARCHAR(64)` | `FK → model_runs`, `NOT NULL` | Associated run ID |
| `split_name` | `VARCHAR(50)` | `NOT NULL`, `UQ` | `'train'`, `'validation'`, or `'test'` |
| `metric_name` | `VARCHAR(50)` | `NOT NULL`, `UQ` | E.g. `RandomForestRegressor.MAE` |
| `metric_value` | `NUMERIC(12, 4)` | `NOT NULL` | Measured value |
| `sample_count` | `INTEGER` | `NOT NULL` | Customers evaluated in split |
| `is_baseline` | `BOOLEAN` | `NOT NULL`, default `false`, `UQ` | True for baseline rows |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Insert timestamp |

### 11.3.9 `upload_jobs`

Asynchronous job queue and processing state for user CSV ingestion and scheduled retrains.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `job_id` | `VARCHAR(64)` | `PRIMARY KEY`, `NOT NULL` | Upload job identifier |
| `owner_id` | `VARCHAR(64)` | `NOT NULL`, default `'system'` | Submitting owner |
| `dataset_id` | `VARCHAR(64)` | `NULL` | Target dataset ID |
| `filename` | `VARCHAR(255)` | `NOT NULL` | Uploaded filename |
| `status` | `VARCHAR(32)` | `NOT NULL`, default `'queued'` | `queued`/`processing`/`completed`/`failed`/`cancelled` |
| `stage` | `VARCHAR(64)` | `NOT NULL`, default `'queued'` | 6 active pipeline stages or terminal state |
| `currency` | `VARCHAR(3)` | `NOT NULL`, default `'GBP'` | Currency code |
| `horizon_days` | `INTEGER` | `NOT NULL`, default `90` | Forecast horizon |
| `raw_rows` | `INTEGER` | `NULL` | Input CSV row count |
| `clean_rows` | `INTEGER` | `NULL` | Retained clean rows |
| `customers_processed` | `INTEGER` | `NULL` | Scored customer count |
| `model_run_id` | `VARCHAR(64)` | `NULL` | Resulting model run ID |
| `cutoff_date` | `DATE` | `NULL` | Derived prediction cutoff |
| `evaluation_mode` | `VARCHAR(64)` | `NULL` | E.g. `out_of_time_rf` |
| `summary_notes` | `TEXT` | `NULL` | JSON cleaning audit summary |
| `error_message` | `TEXT` | `NULL` | Sanitized failure detail |
| `csv_text` | `TEXT` | `NULL` | Retained CSV payload for retry / scheduled retrain |
| `mapping_json` | `TEXT` | `NULL` | JSON column mapping |
| `date_format` | `VARCHAR(20)` | `NOT NULL`, default `'auto'` | `'auto'`, `'day_first'`, or `'month_first'` |
| `decimal_separator` | `VARCHAR(4)` | `NOT NULL`, default `'.'` | `'.'` or `','` |
| `dataset_name` | `VARCHAR(255)` | `NULL` | Optional custom dataset title |
| `cancel_requested` | `BOOLEAN` | `NOT NULL`, default `false` | Cooperative cancel flag |
| `worker_id` | `VARCHAR(64)` | `NULL` | Claiming worker identifier |
| `started_at` | `TIMESTAMPTZ` | `NULL` | Processing start timestamp |
| `heartbeat_at` | `TIMESTAMPTZ` | `NULL` | Last worker heartbeat |
| `drift_json` | `TEXT` | `NULL` | JSON input/prediction drift report |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Queue insertion timestamp |
| `completed_at` | `TIMESTAMPTZ` | `NULL` | Terminal completion timestamp |

### 11.3.10 `validation_reports`

Persisted pre-flight/ingestion validation verdict and per-check metrics for an upload job.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `report_id` | `VARCHAR(64)` | `PRIMARY KEY`, `NOT NULL` | Report identifier |
| `owner_id` | `VARCHAR(64)` | `NOT NULL`, default `'system'` | Tenant owner ID |
| `dataset_id` | `VARCHAR(64)` | `NULL` | Associated dataset ID |
| `job_id` | `VARCHAR(64)` | `FK → upload_jobs.job_id (ON DELETE CASCADE)`, `UNIQUE`, `NULL` | One-to-one upload job link |
| `verdict` | `VARCHAR(16)` | `NOT NULL` | `'pass'`, `'warn'`, or `'fail'` |
| `checks_json` | `TEXT` | `NOT NULL` | JSON array of check results |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Report timestamp |

### 11.3.11 `audit_logs`

Tenant-scoped audit trail recording dataset uploads, metadata edits, member changes, and deletions.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `VARCHAR(64)` | `PRIMARY KEY`, `NOT NULL` | Event ID |
| `owner_id` | `VARCHAR(64)` | `NOT NULL`, default `'system'` | Workspace owner ID |
| `action` | `VARCHAR(64)` | `NOT NULL` | Event action name |
| `resource_type` | `VARCHAR(32)` | `NOT NULL` | E.g. `dataset`, `workspace`, `member` |
| `resource_id` | `VARCHAR(64)` | `NULL` | Target resource ID |
| `resource_name` | `VARCHAR(255)` | `NULL` | Human-readable label |
| `details_json` | `TEXT` | `NULL` | JSON event details |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Event timestamp |

### 11.3.12 `column_mapping_presets`

Saved CSV header signatures and formatting choices remembered across repeat uploads per user.

| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `owner_id` | `VARCHAR(64)` | `PK (1/2)`, `NOT NULL`, default `'system'` | Tenant owner ID |
| `header_signature` | `VARCHAR(64)` | `PK (2/2)`, `NOT NULL` | Hash of normalized CSV headers |
| `columns_json` | `TEXT` | `NOT NULL` | JSON ordered header list |
| `mapping_json` | `TEXT` | `NOT NULL` | JSON saved column mapping |
| `currency` | `VARCHAR(3)` | `NOT NULL`, default `'GBP'` | Preferred currency |
| `date_format` | `VARCHAR(20)` | `NOT NULL`, default `'auto'` | Preferred date order |
| `decimal_separator` | `VARCHAR(4)` | `NOT NULL`, default `'.'` | Preferred decimal symbol |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Last-used timestamp |

## 11.4 Relationships, Constraints & Row-Level Security

- **Cascading deletes (`ON DELETE CASCADE`):** Deleting a `workspace` removes its `datasets` and `workspace_members`. Deleting a `customer` removes its `customer_metrics` and `predictions`. Deleting a `model_run` removes its `predictions` and `evaluation_metrics`. Deleting an `upload_job` removes its `validation_report`.
- **Uniqueness guarantees:** One `workspace` per `owner_id`; one `customer_metric` per `(owner_id, dataset_id, customer_id, snapshot_date)`; one `prediction` per `(owner_id, customer_id, model_run_id)`; one `evaluation_metric` per `(owner_id, model_run_id, split_name, metric_name, is_baseline)`; one `workspace_member` per `(workspace_id, member_email)`; one `validation_report` per `job_id`.
- **Row-Level Security (`backend/app/db/rls.py`):**
  - **Demo-readable & shareable tables** (`workspaces`, `datasets`, `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`): `SELECT` allowed when `vyora_can_read_owner(owner_id)` (owner, `'system'` demo, or verified-email collaborator). `UPDATE` on `datasets`/`model_runs` allowed for owner or `editor`; `DELETE` strictly owner-only.
  - **Private tenant tables** (`upload_jobs`, `validation_reports`, `audit_logs`, `column_mapping_presets`, `workspace_members`): Strictly `owner_id = vyora_current_owner_id()` (with `workspace_members` `SELECT` also permitting a collaborator's verified email, and `audit_logs` `INSERT` permitting `editor` actions).

## 11.5 Indexes

| Table | Index Name | Columns / Expression | Purpose |
|---|---|---|---|
| `datasets` | `ix_datasets_owner_created` | `(owner_id, created_at DESC)` | Dataset switcher ordering |
| `datasets` | `ix_datasets_workspace` | `(workspace_id)` | Workspace join/cascade |
| `workspace_members` | `ix_workspace_members_owner` | `(owner_id)` | Owner member listing |
| `workspace_members` | `ix_workspace_members_member_email` | `(member_email)` | Shared workspace lookup |
| `customers` | `ix_customers_owner_dataset_country` | `(owner_id, dataset_id, lower(country))` | Case-insensitive country filter |
| `model_runs` | `ix_model_runs_owner_created` | `(owner_id, created_at DESC, cutoff_date DESC, model_run_id)` | Latest run history |
| `model_runs` | `ix_model_runs_owner_dataset_created` | `(owner_id, dataset_id, cutoff_date DESC, created_at DESC, model_run_id)` | Latest dataset run lookup |
| `predictions` | `ix_predictions_owner_model_run` | `(owner_id, model_run_id)` | Run prediction scans |
| `predictions` | `ix_predictions_scope_run_rev_cust` | `(owner_id, dataset_id, model_run_id, predicted_90d_revenue DESC, customer_id)` | Fast ranked forecast pagination |
| `upload_jobs` | `ix_upload_jobs_owner_created` | `(owner_id, created_at DESC)` | Upload history ordering |
| `upload_jobs` | `ix_upload_jobs_owner_dataset` | `(owner_id, dataset_id)` | Dataset-scoped job lookup |
| `validation_reports` | `ix_validation_reports_owner_dataset` | `(owner_id, dataset_id)` | Dataset validation lookup |
| `audit_logs` | `ix_audit_logs_owner_created` | `(owner_id, created_at DESC)` | Recent activity log pagination |
| `column_mapping_presets` | `ix_column_mapping_presets_owner_updated` | `(owner_id, updated_at DESC)` | Preset recall ordering |

## 11.6 Notes on Key Design Choices

- **No destructive `NULL → 0` coercion:** Optional customer fields (`name`, `email`, `country`, `segment`, `churn_risk`, `confidence_low/high`, `predicted_orders`) remain `NULL` when absent in the source export so the UI never displays fabricated values.
- **Historical vs forecast separation:** Observed metrics live exclusively in `customer_metrics`, while model outputs live exclusively in `predictions` linked to a versioned `model_run_id`.
- **Idempotent repeat imports:** Composite unique constraints allow `PipelineImporter` to reject silent overwrites of published runs while safely tolerating exact retries.

---

**Navigation:** [← Previous: 10. UML Diagrams](10-UML-DIAGRAMS.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 12. GUI Design →](12-GUI-DESIGN.md)
