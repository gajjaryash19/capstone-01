# M2 Work Summary

> **22 December 2026 update**. The [verified v2 rerun](model_evaluation_report.md) supersedes the historical export status and remaining workbook action below. All 15 exports passed validation. The backend dry run reconciled 5,852 forecasts without committing database changes.

**Role:** M2 — data cleaning, customer features, forecasting, evaluation, and M3 data handoff.

**Current repository state:** The M2 policy, model comparison, rolling evaluation, gains/lift, sensitivity analysis, provenance, documentation, and tests were implemented on `feature/m2-approved-modeling` and merged through PR #55. Later project changes moved the shared implementation into `clv_core/` and the offline scripts into `ml/`. The active checkout is `feature/m2-final-artifacts`, created from the latest pulled `main`; no commit or push has been made from it. `main` remains untouched by this work session.

## 1. What M2 owns

M2 prepares the public UCI Online Retail II transactions for customer-level analysis, builds features from history available before a cutoff, predicts signed revenue in the next 90 days, compares the forecast with simple baselines and candidate models, and publishes audited artifacts for M3. This forecast is a GBP revenue proxy. It is not profit, total lifetime customer value, churn probability, or causal proof that a marketing action will work.

## 2. Earlier M2 contribution

The previously merged M2 work established the offline pipeline and M3 import format:

- `ml/src/clean.py` reads the UCI workbook, records source sheet and row provenance, applies shared cleaning rules, and writes quality reports and cleaned rows.
- `ml/src/features.py` delegates customer snapshots to `clv_core/`; features use transactions strictly before each cutoff, while the target uses the following 90 days.
- `ml/src/modeling.py` fits and evaluates the offline forecast and exports customer metrics, predictions, evaluation results, and run metadata.
- `ml/src/handoff.py` serializes customer metrics, signed forecasts, model provenance, and evaluation results for the M3 importer.
- `docs/data/data_policy.md`, `docs/data/output_contract.md`, `docs/data/model_card.md`, and `docs/data/model_evaluation_report.md` explain policy, field meanings, intended use, limitations, and measured results.
- The source workbook and processed transaction lines are local-only inputs and are excluded from Git.

The current shared policy identifier in `clv_core/config.py` is `m1-cleaning-policy-approved-v1`. M1's merged repository documents mark this policy approved. Generated baseline exports from the earlier `m2-rf-v1` run remain historical snapshots; they do not become current v2 results just because the current policy is approved.

## 3. M2 modeling and cleaning work merged in PR #55

The following commits were included in the merge to `main`:

| Commit | Contribution |
|---|---|
| `b8c3f69` — `feat(data): apply v2 cleaning rules and rolling cutoffs` | Applies the shared cleaning rules, records cancellation sign normalization, separates cross-sheet overlap copies from within-sheet repeats, retains within-sheet repeats in the primary data, adds the two-step purchase target, and configures three 90-day evaluation windows. |
| `d29b6ee` — `feat(data): add model comparison, rolling evaluation and gains report` | Adds Gradient Boosting and two-step buy/spend candidates alongside Random Forest and three simple baselines; evaluates rolling windows; exports decile gains/lift and cleaning-policy sensitivities; records run provenance. |
| `bd2ac5f` — `docs(data): mark v1 metrics historical and update M2 summary` | Marks old model numbers historical and documents the distinction between committed baseline snapshots and future regenerated results. |
| `c86cfc1` — `docs(data): regenerate data quality reports for v2 cleaning` | Regenerates the checked-in data dictionary and workbook audit under the v2 cleaning behavior. |

PR #55 merged these M2 changes. The later shared-core refactor now locates the implementation in `clv_core/` and `ml/`; avoid editing the removed `data-pipeline/` path.

### Cleaning rules and refreshed audit

- Exclude rows with missing customer IDs, unit price at or below zero, and configured non-product stock codes.
- Keep cancellation invoices as signed non-positive revenue. When a source `C` line has a positive calculated amount, normalize the amount to negative and count the adjustment.
- Keep negative quantities when price is positive.
- Exclude exact copies repeated across workbook sheets while retaining within-sheet exact repeats in the primary input. A sensitivity run compares the result after excluding within-sheet repeats.
- Require a customer to have at least one earlier non-cancellation invoice to enter a prediction snapshot. Keep eligible customers with a zero or negative target.
- Use GBP and the fixed final cutoff 2011-09-09. Features never include rows on or after the cutoff; incomplete 90-day targets are rejected.

The audit regenerated in this checkout reports 1,067,371 source rows, 243,007 missing-ID rows, 6,207 lines with non-positive unit price, 5,830 non-product-code rows, 12,133 within-sheet exact repeats retained, and 22,202 cross-sheet overlap copies excluded. It reports **806,150 rows kept**. Rule counts overlap and must not be summed as if they were disjoint.

### Model comparison and evaluation

- The current offline comparison includes `RandomForestRegressor`, `GradientBoostingRegressor`, and `TwoStepBuySpend` plus `baseline_prev90`, `baseline_rate`, and `baseline_zero`.
- The two-step candidate estimates the probability of a future non-cancellation purchase and multiplies it by signed revenue conditional on a purchase. The purchase label is a training target only; it is never added as a forecast feature.
- The fixed validation/test evaluation is kept in the format M3's importer accepts. Supplementary rolling results are written separately for cutoffs 2011-03-01, 2011-06-01, and 2011-09-09. At each cutoff, only prior labels whose entire 90-day target window has ended are eligible for training.
- `decile_gains.csv` reports cumulative revenue capture and lift by forecast rank. Capture/lift are marked not interpretable when total signed revenue is not positive.
- `cleaning_sensitivity.csv` compares the primary policy with one-at-a-time alternatives excluding negative-quantity rows or within-sheet exact duplicates.
- Random Forest remains the production forecast. Time-boxed tuning and any model switch require review of the results against all baselines; a model need not win every metric on every split.

### Reproducibility and handoff

Model run metadata includes a run ID, random seed, source code commit, tracked-worktree dirty status, SHA-256 hash of the cleaned data, cutoffs, cohort counts, model names, policy version, and evaluation summary. The prediction handoff includes `customer_id`, signed forecast, cutoff, horizon, and run ID; it retains `predicted_90d_revenue` as a compatibility field until the backend schema changes. Negative forecasts are valid.

The raw workbook, processed customer rows, secrets, customer names, and customer emails are not committed or added to model logs. Only public UCI and synthetic data may be used until the agreed two-user isolation test, deletion endpoint, HTTPS, backups, and retention controls are live. The M2 report describes churn indicators and segments as rule-based where the application provides them.

## 4. Current files that document the M2 work

| Path | Purpose |
|---|---|
| `clv_core/config.py`, `clv_core/cleaning.py`, `clv_core/features.py`, `clv_core/models.py` | Shared policy, cleaning, leakage-free features, models, baselines, and diagnostics used by offline and backend flows. |
| `ml/src/clean.py`, `ml/src/features.py`, `ml/src/modeling.py`, `ml/src/handoff.py`, `ml/src/rerun_local.py` | Offline workbook audit, feature/model workflow, M3 handoff, and artifact regeneration/verification. |
| `ml/tests/` | Pipeline, leakage, model, handoff, analytics, and local rerun tests. |
| `docs/data/data_policy.md`, `docs/data/output_contract.md`, `docs/data/model_card.md` | Approved M1 policy, M3 contract, and M2 model documentation. |
| `docs/data/data_quality_report.md`, `docs/data/data_quality_report.csv`, `docs/data/data_dictionary.csv` | Measured workbook audit and field descriptions. |
| `docs/data/model_evaluation_report.md` | Historical model results and an explicit warning that they need regeneration under the current policy/model version. |
| `docs/data/second_dataset_validation.md` | Synthetic EUR B2B cross-business stress test. It is not a second real retailer dataset. |

Generated exports under `ml/data/exports/` include customer metrics, forecasts, backtest predictions, fixed evaluation, segment metrics, feature importance, model-run JSON, M3 JSON handoff, decile gains, cleaning sensitivity, and rolling-origin predictions/evaluation/summary.

## 5. Verification and artifact-refresh status

- M2 suite run from this checkout: `.venv\Scripts\python.exe -m pytest ml/tests -q -o addopts=` — **33 passed**. The suite emitted 300 scikit-learn parallel-worker warnings during phase-three analytics.
- `git diff --check` passed for the earlier working changes in the implementation session; `main` had since been pulled and the new feature branch started clean.
- Workbook cleaning succeeded using the local workbook path. It regenerated the audit report and ignored `ml/data/processed/clean_lines.csv.gz`.
- The full real-workbook modeling command exited before writing new model exports in this environment. The checked-in files under `ml/data/exports/` still identify run `m2-rf-v1`, generated 2026-12-16 under the earlier draft policy. Do not present those values as results from the approved policy or candidate suite.
- Full repository pytest with its default `--cov` options did not start because the local `.venv` lacks `pytest-cov`. M2 tests were run with `-o addopts=` and passed.
- No commit or push has been made from `feature/m2-final-artifacts`.

## 6. Remaining M2 action

The M2 implementation is merged and its targeted test suite passes. The remaining practical step is to regenerate and review the model artifacts under the approved policy using `ml/src/rerun_local.py --input <local-workbook-path>`. If the modeling process again exits without output, investigate its local resource limit before claiming fresh metrics. Then validate the generated M3 artifacts with `python -m backend.app.cli.import_pipeline --dry-run` when the local backend database setup is available. Keep any artifact refresh as a separate commit from this summary and from the already-reviewed cleaning report.
