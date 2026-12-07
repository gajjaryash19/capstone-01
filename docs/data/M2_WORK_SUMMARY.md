# M2 Work Summary

**Role:** M2 — data pipeline, cleaning policy, customer metrics, forecasting, and data handoff  
**Status:** The repository contains the pipeline, measured exports, importer integration, and tests. The data policy and model use remain proposals pending team review. This document's earlier branch/commit references are historical notes from the original M2 handoff, not the current workspace state.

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
