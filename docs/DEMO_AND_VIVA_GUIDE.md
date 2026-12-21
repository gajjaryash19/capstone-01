# Vyora Presentation, 5-Minute Live Demo & Viva Q&A Guide (`F-104`–`F-107`)

## Real Database Schema Reference (Aligned with Code & Alembic `0001`–`0009`)
Never reference deprecated/non-existent table names (such as `pipeline_runs`). The live PostgreSQL schema consists of:
- `workspaces`, `workspace_members`
- `datasets`, `upload_jobs`, `validation_reports`
- `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`
- `audit_logs`, `column_mapping_presets`

## Code-Aligned Presentation Slide Outline (`F-104`)
1. **Title**: Vyora — Customer Lifetime Value & Retention Intelligence Platform.
2. **Problem**: Small e-commerce stores rely on spreadsheets or raw revenue totals that ignore returns, repeat-buying cadence, and churn timing.
3. **Architecture**: React/Vite SPA + FastAPI API (`backend/app/main.py`) + PostgreSQL-backed background worker (`backend/app/worker.py`) + shared `clv_core` ML package + Supabase Auth (JWKS) & RLS (`0007`/`0008`).
4. **Data Policy & Cleaning**: Signed net revenue preserved (returns/cancellations stay negative), pre-flight CSV checks (`validate_csv_transactions`), remembered `column_mapping_presets`, mixed-currency warnings, and drift detection (`drift_service.py`).
5. **Leakage-Free Modeling**: Strict `< cutoff` features and `[cutoff, cutoff + horizon_days)` targets in `clv_core/features.py`, `RandomForestRegressor` with temporal `train -> validation` tuning, benchmarked against `LinearRidgeBaseline`, `BGNBD_GammaGamma`, `baseline_prev90`, `baseline_rate`, and `baseline_zero`.
6. **Honest Evaluation Diagnostics**: Gains/Lift curves, Spearman rank correlation, calibrated 80% spend intervals, trained purchase classifier vs. rule-based comparison, paired bootstrap 95% CI significance checks, and artifact provenance (`seed`, `data_hash`).
7. **Database Schema & Tenant Isolation**: Show only the 12 live tables listed above (`workspaces`, `workspace_members`, `datasets`, `upload_jobs`, `validation_reports`, `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`, `audit_logs`, `column_mapping_presets`) with `owner_id` scoping and RLS policies.
8. **Product Workflow**: Dataset Switcher, Customer Directory & Profile (low–high range, permutation drivers, insufficient-history gate), Action Center outreach queues, Email Tool export, What-If Win-Back Simulator, and Top Product insights.
9. **Security & CI Quality Gates**: `X-Request-ID` tracing, upload rate limiting, production CORS/docs lockdown, secret scanning, OpenAPI sync & contract fuzzing, `@axe-core/playwright`, Docker size budgets + Trivy scan, deploy/load smoke tests.
10. **Limitations & Next Steps**: Offline UCI workbook rerun awaiting local `online_retail_II.xlsx`, real second-shop external validation (current `validate_second_dataset.py` is synthetic EUR B2B), real shop-owner usability sessions (`F-70`), hosted verified-email hook verification (`F-112`), and live staging/production hosting.

## 5-Minute Live Demo Script
1. **0:00–1:00 — Problem & Demo Workspace**: Sign in via Supabase Auth (`/login`), inspect `/app` KPIs on the read-only UCI Online Retail II baseline, and highlight the signed-revenue policy (returns preserved).
2. **1:00–2:30 — CSV Upload & Pre-Flight Checks**: Open `/app/upload`, upload a store CSV, show remembered column mapping, mixed-currency check, 5-row date/decimal sample verification, and the 6-stage live pipeline (`validating` -> `cleaning` -> `features` -> `training` -> `evaluating` -> `saving`) with Cancel/Retry controls.
3. **2:30–3:30 — Model Evaluation & Honest Diagnostics**: Open `/app/evaluation` to show Random Forest vs `LinearRidgeBaseline`, `BGNBD_GammaGamma`, `baseline_prev90`, `baseline_rate`, Gains/Lift curve (*"Top 20% captures X% of future spend"*), Spearman rank correlation, 80% spend range coverage, bootstrap 95% CI significance, and saved run provenance (`seed`, `dataHash`).
4. **3:30–4:30 — Customer Profile & Action Center**: Open a customer profile (`/app/customers/:id`) to show low-to-high forecast spend range, permutation drivers, and insufficient-history gate; then open `/app/insights` for the Action Center queues, Email Tool export, and What-If Win-Back Simulator.
5. **4:30–5:00 — Multi-Dataset Isolation & Account Controls**: Switch datasets in the header, export formula-safe CSV from `/app/customers`, and visit `/app/profile` to show Activity Log, Team Sharing, Auto-Retrain cadence, and the workspace deletion confirmation. Explain that Supabase login removal is separate.

## Viva Q&A Prep
- **Q: How do you prevent data leakage in CLV forecasting?**
  - A: `clv_core/features.py` builds features strictly from transactions `< cutoff` and targets from `[cutoff, cutoff + horizon_days)`, while `check_target_is_observed` rejects censored cutoffs. Hyperparameter tuning runs strictly on `train -> validation` before touching `test`.
- **Q: How is user data isolated?**
  - A: Verified Supabase JWTs (`ES256`/`RS256` JWKS) bind `owner_id` in both SQLAlchemy queries and PostgreSQL Row-Level Security (`app.current_owner_id` + `vyora_current_owner_id()`).
- **Q: Why keep negative net revenue instead of clipping at zero?**
  - A: High-return customers reduce real net revenue; preserving sign avoids inflating CLV estimates for return-heavy accounts and matches the approved `m1-cleaning-policy-approved-v1` policy.
