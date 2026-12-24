# Vyora Presentation, 5-Minute Live Demo & Viva Q&A Guide (`F-104`–`F-107`)

## Offline presentation

Open [the slides](index.html) from a local checkout in Chromium. Keep the whole demo folder together. Use the arrow keys or Previous and Next. On slide 7 play the [silent recording](workflow.webm) or use the [eight-page PDF](Vyora.pdf) and play the video separately. The recording uses the Playwright sample account and mocked responses. It illustrates navigation and export. Use the [Compose checks](../testing/FINAL_VALIDATION.md) for evidence of database and worker integration.

Allow one minute for slides 1 and 2, one for architecture and dates, ninety seconds for the results, one minute for the walkthrough and thirty seconds for the release decision. The expanded topic outline below doubles as viva notes.

## Real Database Schema Reference (Aligned with Code & Alembic `0001`–`0009`)
Never reference deprecated/non-existent table names (such as `pipeline_runs`). The live PostgreSQL schema consists of:
- `workspaces`, `workspace_members`
- `datasets`, `upload_jobs`, `validation_reports`
- `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`
- `audit_logs`, `column_mapping_presets`

## Code-Aligned Presentation Slide Outline (`F-104`)
1. **Title**: Vyora — Customer Lifetime Value & Retention Intelligence Platform.
2. **Problem**: Small e-commerce stores rely on spreadsheets or raw revenue totals that ignore returns, repeat-buying cadence, and churn timing.
3. **Architecture**: React/Vite SPA + FastAPI API (`backend/app/main.py`) + PostgreSQL-backed background worker (`backend/app/worker.py`) + shared `clv_core` ML package + Supabase Auth (JWKS) & RLS (`0007`/`0008`/`0009`).
4. **Data Policy & Cleaning**: Signed net revenue preserved (returns/cancellations stay negative), pre-flight CSV checks (`validate_csv_transactions`), remembered `column_mapping_presets`, mixed-currency warnings, and drift detection (`drift_service.py`).
5. **Leakage-Free Modeling**: Strict `< cutoff` features and `[cutoff, cutoff + horizon_days)` targets in `clv_core/features.py`, `RandomForestRegressor` with temporal `train -> validation` tuning, benchmarked against `LinearRidgeBaseline`, `BGNBD_GammaGamma`, `baseline_prev90`, `baseline_rate`, and `baseline_zero`.
6. **Honest Evaluation Diagnostics**: Gains/Lift curves, Spearman rank correlation, nominal 80% spend intervals and measured coverage, trained purchase classifier vs. rule-based comparison, paired bootstrap 95% CI significance checks, and artifact provenance (`seed`, `data_hash`).
7. **Database Schema & Tenant Isolation**: Show only the 12 live tables listed above (`workspaces`, `workspace_members`, `datasets`, `upload_jobs`, `validation_reports`, `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`, `audit_logs`, `column_mapping_presets`) with `owner_id` scoping and RLS policies.
8. **Product Workflow**: Dataset Switcher, Customer Directory & Profile (low–high range, permutation drivers, insufficient-history gate), Action Center outreach queues, Email Tool export, What-If Win-Back Simulator, and Top Product insights.
9. **Security & CI Quality Gates**: `X-Request-ID` tracing, upload rate limiting, production CORS/docs lockdown, secret scanning, OpenAPI sync & contract fuzzing, `@axe-core/playwright`, Docker size budgets + Trivy scan, deploy/load smoke tests.
10. **Limitations and next steps**. The [UCI evaluation](../data/model_evaluation_report.md) covers 5,253 test customers. Random forest captured 72.3% of signed sales in the top fifth, with GBP 386.99 mean absolute error. Gradient boosting reached GBP 381.44. On the separate [H&M 54K real benchmark](../data/second_dataset_validation.md) (54,431 buyers, dimensionless price index, no returns), Huber gradient boosting beat Random Forest by 13.76 index pts (69.87 vs 83.64) with 82.27% coverage using split-conformal 80% intervals. Independent real single-currency orders with returns, owner sessions, hosted identity tests and recovery evidence remain open.

## 5-Minute Live Demo Script
1. **0:00–1:00 — Problem & Demo Workspace**: Sign in via Supabase Auth (`/login`), inspect `/app` KPIs on the read-only UCI Online Retail II baseline, and highlight the signed-revenue policy (returns preserved).
2. **1:00–2:30 — CSV Upload & Pre-Flight Checks**: Open `/app/upload`, upload a store CSV, show remembered column mapping, mixed-currency check, 5-row date/decimal sample verification, and the 6-stage live pipeline (`validating` -> `cleaning` -> `features` -> `training` -> `evaluating` -> `saving`) with Cancel/Retry controls.
3. **2:30–3:30 — Model Evaluation & Honest Diagnostics**: Open `/app/evaluation` to show Random Forest vs `LinearRidgeBaseline`, `BGNBD_GammaGamma`, `baseline_prev90`, `baseline_rate`, Gains/Lift curve (*"Top 20% captures X% of future spend"*), Spearman rank correlation, 80% spend range coverage, bootstrap 95% CI significance, and saved run provenance (`seed`, `dataHash`).
4. **3:30–4:30 — Customer Profile & Action Center**: Open a customer profile (`/app/customers/:id`) to show low-to-high forecast spend range, permutation drivers, and insufficient-history gate; then open `/app/insights` for the Action Center queues, Email Tool export, and What-If Win-Back Simulator.
5. **4:30–5:00 — Multi-Dataset Isolation & Account Controls**: Switch datasets in the header, export formula-safe CSV from `/app/customers`, and visit `/app/profile` to show Activity Log, Team Sharing, Auto-Retrain cadence, and the workspace deletion confirmation. Explain that Supabase login removal is separate.

## Viva Q&A Prep
- **What does the forecast measure?** It estimates signed sales over 90 days. Profit requires cost data, and a lifetime estimate requires a longer horizon and additional assumptions.
- **Why keep the forest when boosting had lower error?** The final test compares fixed candidates. Selecting a new model on those results would turn the test into a tuning set. Compare candidates on new time windows before switching.
- **Does 72.3% imply outreach increased revenue?** No. It describes the share of observed sales among the top-ranked customers. Measure incremental sales using a randomized holdout.
- **Q: How do you prevent data leakage in CLV forecasting?**
  - A: `clv_core/features.py` builds features strictly from transactions `< cutoff` and targets from `[cutoff, cutoff + horizon_days)`, while `check_target_is_observed` rejects censored cutoffs. Hyperparameter tuning runs strictly on `train -> validation` before touching `test`.
- **Q: How is user data isolated?**
  - A: Verified Supabase JWTs (`ES256`/`RS256` JWKS) bind `owner_id` in both SQLAlchemy queries and PostgreSQL Row-Level Security (`app.current_owner_id` + `vyora_current_owner_id()`).
- **Q: Why keep negative net revenue instead of clipping at zero?**
  - A: High-return customers reduce real net revenue; preserving sign avoids inflating CLV estimates for return-heavy accounts and matches the approved `m1-cleaning-policy-approved-v1` policy.

---

[← Demo Folder Index](README.md) · [Documentation Home](../README.md)
