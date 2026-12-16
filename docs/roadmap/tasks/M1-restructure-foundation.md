# M1 — Restructure Foundation

**Size:** L (3+ days)  
**Prerequisites:** M0 completed  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Target structure (Option B — "Lite", recommended)
Keep `backend/` and `frontend/`. Create one shared Python package `clv_core` used by both the API and the offline pipeline:
```text
capstone-01/
├─ backend/            (API, uses clv_core)
├─ frontend/
├─ clv_core/           (NEW: validation, cleaning, features, models, evaluation, segments)
├─ data-pipeline/      (thin command-line wrapper around clv_core)
├─ infra/              (NEW: Dockerfiles, compose, deploy notes)
├─ data/               (NEW: sample CSVs, synthetic data generator)
├─ docs/
└─ tests/
```

## Target data model (add `dataset_id` to data tables)
| Table | Key columns |
|---|---|
| `workspaces` | `id`, `owner_auth_user_id`, `name` |
| `datasets` | `id`, `workspace_id`, `name`, `source_filename`, `currency`, `horizon_days`, `date_min`, `date_max`, `status` |
| `upload_jobs` | `id`, `dataset_id`, `stage`, `status`, `error`, `validation_report_id` |
| `validation_reports` | `id`, `job_id`, `checks` (json), `verdict` (`pass`/`warn`/`fail`) |
| `model_runs` | `id`, `dataset_id`, `algorithm`, `params`, `seed`, `data_hash`, `code_version`, `artifact_uri`, `metrics` (json), `created_at` |
| `customers` | `id`, `dataset_id`, `external_id`, `name`, `email`, `country` |
| `customer_metrics` | `customer_id`, `dataset_id`, `recency`, `frequency`, `monetary`, ... |
| `predictions` | `model_run_id`, `customer_id`, `predicted_net_revenue`, `low`, `high`, `p_active` |
| `evaluation_metrics` | `model_run_id`, `split`, `metric`, `value`, `is_baseline`, `segment` |
| `audit_log` | `id`, `workspace_id`, `action`, `at` |

## Tasks
- [ ] **F-07 (P0)** Create `clv_core` package. Move cleaning, feature, and model code there. One cleaning path only.
  - **Acceptance:** Pipeline CLI and API produce the exact same output on the same input file (verified by automated test).
- [ ] **F-08 (P0)** Schema v2: `workspaces`, `datasets`, `validation_reports`, and `dataset_id` on data tables.
  - **Acceptance:** New Alembic migration with both `upgrade` and `downgrade` tested on a clean DB.
- [ ] **F-09 (P1)** Fix mismatch between docs/slides and DB (`pipeline_runs`): either add the table or remove mentions across docs/slides.
- [ ] **F-10 (P1)** Add indexes (`dataset_id`, customer `external_id`, `segment`, `model_run_id`).
- [ ] **F-11 (P1)** Data import tool for the sample dataset into a demo workspace.
