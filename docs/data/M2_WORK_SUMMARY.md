# M2 Work Summary

**Role:** M2 — data pipeline, cleaning policy, customer metrics, forecasting, and data handoff  
**Current status (2026-12-15):** The original M2 pipeline and handoff are in the project history. Six additional M2 commits are pushed on `feature/m2-zero-baseline`; `main` was not used for these commits. They add a zero-revenue baseline, a draft model card, and rolling-origin evaluation code and documentation. The source workbook remains an external local input. The new pipeline changes have not yet been run against that workbook in this environment, so the committed measured exports and evaluation report still show the earlier `m2-rf-v1` results. Cleaning policy and intended model use still need team approval.

## 1. Git history and what was already merged

The original M2 implementation was committed as `ad38c5b` (`docs(data): propose revenue policy and M2-M3 output contract (#N)`) on `feature/m2-data-policy-contract`. It was pushed and later merged into `main` through PR #11. That commit established the initial offline pipeline; it is part of the project history and is not one of the three new commits listed below.

The first follow-on handoff was organized as three commits on `feature/m2-pipeline-handoff`:

| Commit | Purpose |
|---|---|
| `88ccaaa` — `docs(data): align M2 pipeline scope and contracts` | Updates project and pipeline documentation, adds proposed data-policy and output-contract documents, records dependencies, and ignores processed data. |
| `b183831` — `feat(data): audit workbook and publish cleaning report` | Extends cleaning diagnostics and adds the generated workbook quality report and data dictionary. |
| `cd9a45b` — `feat(data): export evaluated forecasts for M3` | Adds the JSON handoff, evaluation exports/report, and tests for M3 output mapping. |

Those commits were later merged into the project. The current M2 follow-on branch and its latest commits are recorded in section 10. No M2 commits described in this summary were made directly on `main`.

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

## 10. Current M2 follow-on work on `feature/m2-zero-baseline`

These six commits are present on the current feature branch and its remote tracking branch. They follow the earlier M2 handoff commits; they are not commits on `main`.

| Commit | Change |
|---|---|
| `6d00293` — `feat(data): add zero revenue evaluation baseline` | Adds a zero-prediction baseline to validation and fixed-test metric comparisons, the held-out test prediction export, evaluation metadata, and the generated report. |
| `aadb926` — `docs(data): document zero revenue baseline` | Updates the pipeline README and M3 output contract to describe the baseline. |
| `a17d9db` — `docs(data): add draft forecast model card` | Adds the model's purpose, intended and excluded uses, data/target, evaluation approach, limitations, and pre-use actions. |
| `52b382e` — `feat(data): add rolling origin evaluation` | Adds rolling test cutoffs, leakage-aware training-cutoff selection, prediction/evaluation/summary exports, report tables, and model version `m2-rf-v2`. |
| `79b32d3` — `docs(data): document rolling evaluation outputs` | Documents rolling windows, their generated files, and the fact that they are kept outside the current M3 importer split contract. |
| `c63ddd7` — `docs(data): update model card evaluation scope` | Updates the model card to cover the new rolling-evaluation code and mark committed metrics as stale until a rerun. |

### Zero-revenue baseline details

- `baseline_zero` predicts exactly `0.0` for every evaluated customer and preserves the DataFrame index so its predictions align with actuals.
- It is compared against the Random Forest, previous-90-day revenue, and the historical-rate baseline in validation and fixed test metrics. Segment evaluation and JSON handoff evaluation rows are generated from the same evaluation records.
- The held-out test CSV gets a `baseline_zero` column. Run metadata names all three baselines.
- This is a comparison reference, not a trained model. The current dashboard forecast field still uses the Random Forest; the regular customer prediction's named baseline remains the previous-90-day estimate.
- The newly added baseline has no measured result in the committed exports yet. The model must be rerun before quoting its MAE/RMSE.

### Rolling-origin evaluation details

- The configured 90-day evaluation cutoffs are **2011-03-01**, **2011-06-01**, and **2011-09-09**. Their target windows are non-overlapping and fully observed in the supplied workbook's date range.
- For each evaluation cutoff, a prior labelled cutoff is eligible for training only when its complete 90-day target has ended on or before the evaluation cutoff. The implementation rejects overlapping test windows, requires at least three configured test cutoffs, and requires at least two available training cutoffs per window.
- Each cutoff is evaluated against the Random Forest and all three baselines. The generated per-window report includes sample count and MAE/RMSE/bias; the summary includes mean and population standard deviation across windows. That standard deviation describes window-to-window metric spread, not an individual prediction interval.
- Rolling outputs are intentionally separate from `model_evaluation.json`: the current backend importer accepts only `train`, `validation`, and `test` split names. This avoids breaking M3's existing schema while still retaining the extra analysis.
- The model version moves from `m2-rf-v1` to `m2-rf-v2` for the next generated handoff. Since the importer treats published run contents as immutable, the new version gives changed evaluation artifacts a distinct run identity rather than colliding with an already imported v1 run.

### Files changed by the current follow-on work

| File | Change |
|---|---|
| `data-pipeline/modeling.py` | Zero baseline; rolling-origin train/test loop; training availability and window-overlap guards; per-window and aggregate exports; generated report sections. |
| `data-pipeline/config.py` | Three rolling evaluation cutoffs and M2 model version `m2-rf-v2`. |
| `data-pipeline/README.md` | Describes three baselines and fixed plus rolling evaluation; requests team review of both result types. |
| `docs/data/data_policy.md` | Records the supplementary cutoffs and the rule that training labels must be available by each cutoff. |
| `docs/data/output_contract.md` | Documents the three rolling CSV artifacts and their separation from the importer contract. |
| `docs/data/model_card.md` | States intended/not-intended uses, source/target, model, evaluation limitations, and that the existing result files predate the new baselines/windows. |

### Data handling, security, and current verification state

- The Excel workbook remains outside the repository. The local workbook path exists on the user's machine, but no workbook or cleaned transaction file was added to Git by these six commits.
- The new changes do not add secrets, customer contact attributes, inferred churn labels, or fabricated customer profiles. Existing signed revenue behavior is retained.
- The branch was clean and tracking `origin/feature/m2-zero-baseline` at `c63ddd7` when this summary was updated. `main` was not changed by these commits.
- `git diff --check` passed before commit. The latest modeling code and workbook outputs have **not** been run in this environment: `python`/`py` resolve to Windows Store aliases that cannot launch Python. The existing measured exports and `model_evaluation_report.md` therefore still describe the earlier v1 two-baseline run; do not present them as v2 rolling results.
- The earlier 24-test and SQLite dry-run results above are historical verification of the prior implementation, not verification of the zero-baseline/rolling-origin changes. PostgreSQL validation is also still outstanding.

## 11. Team confirmations before further M2 modeling

Get decisions recorded from the owners before treating proposed policy or results as official:

1. **M1 / project lead — scope and claims:** confirm which roadmap items are required for capstone completion; approve the intended statement (“signed 90-day net revenue”, not profit/lifetime value); agree what counts as success and which metric(s) matter.
2. **M1 + M3 — data policy:** approve or amend missing-customer-ID handling, cancellation/return and negative-revenue treatment, non-product codes, duplicate handling, zero/negative price rules, eligibility, GBP currency, and the fixed and rolling cutoff dates.
3. **M3 / backend — handoff contract:** confirm required customer/prediction/evaluation fields, signed-money support, run-version/idempotency expectations, and that rolling-origin files remain analysis-only unless the API contract is deliberately extended.
4. **Frontend owner — display contract:** identify which forecast and evaluation values the UI needs and agree on plain-language labels and how unavailable values are shown. Do not expose churn probability, confidence intervals, or customer contact fields that M2 does not calculate or supply.
5. **Whole team — remaining model scope:** decide whether candidate models (for example linear and gradient boosting), top-customer gains/lift, or a second dataset are required; name an owner and acceptance criteria. A second dataset is optional unless the team makes it a requirement, and its license/currency/target definition must be approved first.
6. **Security/deployment owner — data handling:** confirm where uploaded data may be stored, retention/deletion expectations, access controls, and deployment use. Keep secrets and the raw workbook out of Git; do not use private customer data before the app's security/isolation controls are approved.

## 12. Next M2 execution steps

1. Install a working Python 3 environment and install `data-pipeline/requirements.txt`.
2. Run `clean.py` against the local workbook, then run `modeling.py`; inspect the regenerated baseline and rolling-window results before sharing them.
3. Run the pipeline test suite and fix any failures before submitting the implementation for review.
4. Review the generated exports and report with M1/M3; confirm the model version is v2 and the new run ID is distinct from v1.
5. After team approval, complete only the agreed next metrics/models (likely candidates: other regression models and top-decile gains/lift), update the model card and handoff docs, then open a PR from `feature/m2-zero-baseline` for teammate review.
6. Keep backend authentication, workspace isolation, upload validation, and deployment work with their assigned owners; M2 should support their agreed data contract rather than duplicate those components.
