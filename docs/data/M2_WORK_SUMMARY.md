# M2 Work Summary

**Role:** M2 — data pipeline, cleaning policy, customer metrics, forecasting, and data handoff  
**Status:** Sections 1–9 document the earlier M2 handoff and its historical measurements. The current approved-provisional work and active branch are documented in sections 10–12; their metrics must be regenerated before they are presented as current results.

## 1. Git history and what was already merged

The original M2 implementation was committed as `ad38c5b` (`docs(data): propose revenue policy and M2-M3 output contract (#N)`) on `feature/m2-data-policy-contract`. It was pushed and later merged into `main` through PR #11. That commit established the initial offline pipeline; it is part of the project history and is not one of the three new commits listed below.

The follow-on work is organized as three commits on `feature/m2-pipeline-handoff`:

| Commit | Purpose |
|---|---|
| `88ccaaa` — `docs(data): align M2 pipeline scope and contracts` | Updates project and pipeline documentation, adds proposed data-policy and output-contract documents, records dependencies, and ignores processed data. |
| `b183831` — `feat(data): audit workbook and publish cleaning report` | Extends cleaning diagnostics and adds the generated workbook quality report and data dictionary. |
| `cd9a45b` — `feat(data): export evaluated forecasts for M3` | Adds the JSON handoff, evaluation exports/report, and tests for M3 output mapping. |

The latest recorded Git status was clean on `feature/m2-pipeline-handoff`, with that branch tracking `origin/feature/m2-pipeline-handoff`. No commit was made directly on `main` as part of these three commits.

## 2. Earlier M2 implementation already in `main`

Commit `ad38c5b` created the first end-to-end offline analysis pipeline:

- `data-pipeline/config.py` centralizes workbook paths, column aliases, GBP currency, 90-day horizon, model settings, feature names, and the provisional cleaning policy.
- `data-pipeline/clean.py` reads both sheets of the Online Retail II workbook, normalizes columns, applies the proposed row rules, and writes compressed cleaned lines locally.
- `data-pipeline/features.py` builds customer-level snapshots at historical cutoffs. It uses pre-cutoff transactions for features and a subsequent 90-day window for the target, avoiding use of future target data as a feature.
- `data-pipeline/modeling.py` compares a Random Forest regressor against historical-spend baselines using time-ordered cutoffs and writes analysis exports.
- `data-pipeline/tests/` contains synthetic-data helpers and checks for cleaning and modeling behavior, including cutoff/target handling and zero-target customers.
- `data-pipeline/README.md` documents the offline pipeline and its owner.

This work provides the core pipeline on which the newer audit and M3 handoff work builds.

## 3. New commit 1 — documentation and policy contract

Commit `88ccaaa` makes the project description match what the M2 pipeline actually measures and produces:

- The root `README.md` describes the UCI Online Retail II analysis and a signed 90-day net-revenue forecast. It removes unsupported claims about BG/NBD, Gamma-Gamma, churn probabilities, or customer lifetime profit from the implemented scope.
- `data-pipeline/README.md` explains installation, the clean-and-model workflow, generated artifacts, and that policy and handoff details still need M1/M3 approval.
- `data-pipeline/requirements.txt` lists Python dependencies for reading Excel, processing/modeling data, and running the pipeline tests.
- `docs/data/data_policy.md` documents the proposed source-row rules, customer eligibility, cutoff/target definition, and policy caveats.
- `docs/data/output_contract.md` documents the CSV/JSON files, their field meanings, and the proposed mapping to the M3 importer.
- `.gitignore` excludes `data/processed/`, keeping generated cleaned source data out of version control.

The policy is intentionally marked **proposed**. It should not be treated as the team's final business definition until reviewed and approved.

## 4. New commit 2 — workbook audit and data dictionary

Commit `b183831` expands `data-pipeline/clean.py` diagnostics and records the measured results in:

- `docs/data/data_quality_report.md` — readable summary of dataset coverage, row-rule counts, revenue impact, and caveats.
- `docs/data/data_quality_report.csv` — tabular version of the cleaning-rule audit.
- `docs/data/data_dictionary.csv` — source/output field descriptions.
- `data-pipeline/tests/test_pipeline.py` — additional checks for the cleaning and audit behavior.

The audit records worksheet/source-row provenance and distinguishes exact duplicate copies within one worksheet from copies repeated across the two overlapping worksheets. Repeated invoice/stock-code groups are reported as a diagnostic and are not automatically deleted as duplicates.

### Measured workbook audit

The report describes the supplied UCI Online Retail II workbook, with **1,067,371 raw rows** across the two worksheets and a date range from 2009-12-01 through 2011-12-09. Under the current proposed rules:

- **794,165 rows** remain after cleaning.
- The report identifies **5,875 customers** and **43,876 invoices** after cleaning.
- **243,007 rows** have no customer ID and are excluded from customer-level outputs, while retained in the audit.
- **19,494 cancellation invoice rows** are retained with signed revenue, but their invoices are not counted as regular purchase orders.
- **22,950 negative-quantity rows** are retained when their unit price is positive.
- **6,207 rows** with zero or negative unit price are excluded from customer modeling.
- **5,830 non-product stock-code rows** are excluded by the current configured code list.
- **34,335 exact duplicate rows** are excluded, retaining the first business-line copy. The report breaks this down into **12,133 within-sheet duplicates** and **22,202 repeated copies across worksheets**.
- Duplicate/revenue rule counts can overlap; the report explicitly warns against summing overlapping categories as if they were disjoint.

These counts describe the current implementation and workbook. They do not constitute approval of the underlying business rules.

## 5. New commit 3 — model evaluation and M3 handoff

Commit `cd9a45b` adds `data-pipeline/handoff.py`, extends `config.py` and `modeling.py`, adds `data-pipeline/tests/test_handoff.py`, and commits model/evaluation outputs under `data-pipeline/exports/`.

The handoff keeps source customer IDs as strings, includes model/policy/cutoff provenance, and does not fabricate customer names, emails, company names, churn scores, or confidence intervals. It preserves signed historical and predicted revenue, including negative values, instead of silently clipping them. The tests check the generated mapping and the absence of invented customer fields.

### Generated artifacts

| File | What it contains |
|---|---|
| `data-pipeline/exports/customer_metrics.csv` | One customer-level historical metrics row for each dashboard prediction customer. |
| `data-pipeline/exports/predictions.csv` | 90-day forecasts and baseline values with cutoff, currency, and model/policy versions. |
| `data-pipeline/exports/backtest_predictions.csv` | Actual and predicted customer outcomes for the final held-out test period. |
| `data-pipeline/exports/model_evaluation.csv` | Overall validation and test metrics for the Random Forest and baselines. |
| `data-pipeline/exports/model_evaluation_segments.csv` | Evaluation summaries by customer recency/frequency groups. |
| `data-pipeline/exports/feature_importance.csv` | Feature importance values from the fitted Random Forest. |
| `data-pipeline/exports/model_run.json` | Run provenance, policy/model identifiers, split cutoffs, sample counts, and target details. |
| `data-pipeline/exports/customers_metrics.json` | Customer records mapped to the proposed M3 JSON shape. |
| `data-pipeline/exports/predictions_90d.json` | Run metadata and customer forecast records for the proposed M3 import. |
| `data-pipeline/exports/model_evaluation.json` | Evaluation metrics in the proposed M3 JSON shape. |
| `docs/data/model_evaluation_report.md` | Human-readable measured model results and limitations. |

The customer-level JSON export is large because it stores a record for each eligible customer; the commit's high insertion count comes mainly from generated CSV/JSON rows. The workbook itself is not among the committed files.

### Measured model results

The prediction target is signed net revenue in GBP during the 90 days after a cutoff. The final test cutoff is 2011-09-09. Results in the evaluation report are:

| Split | Model | Customers | Zero-target share | MAE (£) | RMSE (£) | Bias (£) |
|---|---|---:|---:|---:|---:|---:|
| Validation | Random Forest | 4,908 | 66.28% | 272.59 | 1,043.69 | -7.05 |
| Validation | Previous-90-day baseline | 4,908 | 66.28% | 265.75 | 1,118.53 | -3.74 |
| Validation | Rate baseline | 4,908 | 66.28% | 351.71 | 954.17 | 183.43 |
| Test | Random Forest | 5,253 | 56.10% | 382.65 | 1,935.87 | -168.39 |
| Test | Previous-90-day baseline | 5,253 | 56.10% | 402.97 | 2,069.08 | -180.64 |
| Test | Rate baseline | 5,253 | 56.10% | 412.87 | 1,884.69 | -35.72 |

The Random Forest has the lowest test MAE; the rate baseline has the lowest test RMSE. Performance is mixed, so the report does not claim a general accuracy percentage or that the model is best on every metric.

## 6. Dataset and generated data handling

- The Excel workbook is external input and must remain local; it is not committed to this branch. `.gitignore` excludes Excel files and the raw-data directory.
- Cleaned transaction data is written under ignored `data/processed/` and is not part of the commits.
- The exported CSV and JSON results under `data-pipeline/exports/` are included in commit `cd9a45b` for review and downstream integration.
- The data is the UCI Online Retail II dataset. The project documentation records its source and CC BY 4.0 license attribution.

## 7. Remaining review and integration work

1. **M1/M3 approve the cleaning policy.** In particular, confirm missing-ID treatment, non-product stock-code exclusions, duplicate handling, cancellation treatment, zero/negative prices, and prediction cutoffs.
2. **M1/M2/M3 approve the intended model use.** The final test is one historical window, September–December 2011, and may reflect seasonality. Forecasts are revenue estimates, not profit or causal marketing impact.
3. **Validate PostgreSQL integration.** The importer accepts signed GBP amounts, retains run provenance, preserves unavailable attributes, rejects changed published artifacts, and supports dry-run. It was validated against the committed exports using disposable SQLite in this workspace; a PostgreSQL migration/import validation still requires a provisioned disposable PostgreSQL database.
4. **Keep unsupported analytics explicit.** The pipeline does not calculate status, segment, churn risk, confidence intervals, customer contact data, or predicted order counts. These fields remain unavailable rather than being inferred.
5. **Frontend may proceed against the published API schemas with mock data.** Segment browsing, prediction browsing, insights/recommendations, and historical trajectories are not backend endpoints; defer live integration for these views until their definitions are approved.

## 8. Running the pipeline

From the repository root, with the workbook stored locally at `data/raw/online_retail_II.xlsx`:

```powershell
pip install -r data-pipeline/requirements.txt
python data-pipeline/clean.py --input data/raw/online_retail_II.xlsx
python data-pipeline/modeling.py
pytest data-pipeline/tests -q
```

The cleaner also accepts an external workbook path through `--input`. Review regenerated reports and exports before sharing them. The tests use small synthetic data for pipeline behavior; they do not require committing the original workbook.

## 9. Verification and collaboration notes

The current integration workspace passed `python -m pytest -q` (**24 passed**) and an actual-export dry-run in a disposable SQLite database (**5,852 customers, 5,852 predictions, 24 evaluation metrics; all tables empty after rollback**). The original workbook is not included in this workspace, so the committed measured exports cannot be regenerated here. PostgreSQL-specific validation remains outstanding for lack of a disposable PostgreSQL service.

## 10. Team-approved M2 scope (2026-12-17)

The team replied with the following defaults. The data rules remain **proposed** and the resulting artifacts **provisional** until M1/M3 review and approval.

- **Claims and success:** Describe the output as a signed 90-day net-revenue forecast in GBP, a revenue proxy. Do not describe it as profit or lifetime CLV. Success means a reproducible, leakage-free pipeline with honest baselines; it does not require beating every baseline on every split. Label any churn indicator or segment as rule-based, not AI.
- **Primary cleaning policy:** Exclude missing customer IDs, unit prices at or below zero, configured non-product codes, and exact cross-worksheet overlap copies. Keep cancellations with signed negative revenue. Keep negative quantities when price is positive. Retain within-worksheet exact duplicates in the proposed primary input, then compare a sensitivity run that removes them. Eligibility requires a prior non-cancellation invoice. Currency is GBP and the fixed final cutoff is 2011-09-09.
- **Required model evaluation:** At least three non-overlapping 90-day rolling windows and a gains/lift report. Also compare Gradient Boosting and an exploratory two-step buy/spend model. Time-box tuning. Keep Random Forest as the production forecast unless a candidate clearly beats the baselines under a team-approved decision rule.
- **Run provenance and M3 mapping:** Include `seed`, `code_commit`, and `data_hash` in run metadata. Export `customer_id`, signed forecast, cutoff, horizon, and run ID. Keep the legacy importer field as a compatibility alias until M3 changes its schema. Keep rolling metrics in the separate report because M3 only accepts its current split names.
- **Security boundary:** Use only public UCI or synthetic data until user isolation, deletion, HTTPS, backups, and retention protections are live. The workbook and processed lines stay outside Git.

The backend's shared read-only `Demo (UCI)` dataset and frontend display rules are assigned to those owners. M2 provides the signed forecast and null/unavailable attributes without inventing customer details; do not change those owners' API or UI work unilaterally.

## 11. Implementation currently on `feature/m2-approved-modeling`

The branch was created from the latest `origin/main` after the previous M2 branch had fallen behind. No commit or push has been made for this work; keep it off `main`.

| File | Current change |
|---|---|
| `data-pipeline/config.py` | Adds the three rolling cutoffs (2011-03-01, 2011-06-01, 2011-09-09); versions the model and proposed cleaning policy as v2. |
| `data-pipeline/clean.py` | Forces `C` invoice line revenue non-positive and audits any sign normalization; excludes exact duplicates from later worksheets while retaining within-worksheet duplicates; records cleaning-rule counts. |
| `data-pipeline/features.py` | Adds the future non-cancellation purchase indicator used only as the two-step model's training label, not as a feature. |
| `data-pipeline/modeling.py` | Compares Random Forest, Gradient Boosting, two-step buy/spend, and previous-90-day, rate, and zero baselines; runs three leakage-aware rolling windows; writes cumulative decile gains/lift and two one-factor cleaning sensitivity scenarios; records a data hash, code commit, seed, run ID, and dirty-worktree flag. Random Forest remains the shipped forecast pending review. |
| `data-pipeline/handoff.py` | Adds `signed_90d_forecast`, `cutoff`, `horizon`, and `run_id`; retains `predicted_90d_revenue` for the existing importer; adds seed/code/data provenance to run metadata. Negative forecasts remain valid. |
| `data-pipeline/tests/test_pipeline.py` | Updates duplicate expectations and adds checks for cross-sheet exclusion, positive-quantity cancellations, target purchase labeling, and rolling cutoff spacing. |
| `data-pipeline/tests/test_handoff.py`, `data-pipeline/tests/test_modeling.py` | Covers the expanded handoff fields, zero-baseline row alignment, and decile gain/lift behavior. |
| `README.md` | Replaces lifetime-value claims in the subtitle, states that the forecast is signed 90-day revenue in GBP and a proxy, and identifies churn/segments as rule-based. |
| `docs/data/data_policy.md`, `docs/data/output_contract.md`, `docs/data/model_card.md`, `data-pipeline/README.md` | Record proposed cleaning rules, the security gate, fixed and rolling outputs, sensitivity, model comparisons, intended use, and provisional status. |
| `docs/data/model_evaluation_report.md` | Marks the checked-in v1 numbers as historical until regenerated. |

### Evaluation/report outputs expected after rerun

- `rolling_origin_predictions.csv`, `rolling_origin_evaluation.csv`, `rolling_origin_summary.csv`
- `decile_gains.csv` with cumulative capture and lift; negative/non-positive total signed revenue is marked non-interpretable rather than divided into a misleading ratio.
- `cleaning_sensitivity.csv` with the primary policy, an alternative excluding negative quantities, and an alternative excluding within-sheet exact duplicates. Each row includes sample size, removed count/revenue, MAE/RMSE/bias, and deltas from the primary policy.
- Existing fixed validation/test files will include all three candidate models and baselines. The M3 evaluation importer remains limited to `train`, `validation`, and `test`; supplementary rolling results stay in CSV/report files.

## 12. Remaining verification and review gates

1. Regenerate cleaned lines from the original local workbook. This is required because earlier cleaned artifacts excluded within-sheet duplicates under the old policy.
2. Run the M2 tests and modeling pipeline; inspect generated audit counts, all model metrics, rolling windows, gains/lift, and both sensitivity alternatives. Do not quote the old committed metrics as v2 results.
3. Review the now-provisional policy, thresholds, cutoffs, and model-selection rule with M1/M3. If no candidate clearly beats the baselines, retain Random Forest as specified.
4. Confirm M3 accepts the additive handoff fields, signed values, new run ID, and provenance; validate PostgreSQL import when a disposable PostgreSQL instance is available.
5. Keep frontend null display and `Demo (UCI)` read-only behavior with the frontend/backend owners. Continue using public UCI or synthetic data until the security gates are live.

The current environment has not yet generated the new outputs. The prior `24 passed` result in section 9 describes earlier code, not this branch's changes.
