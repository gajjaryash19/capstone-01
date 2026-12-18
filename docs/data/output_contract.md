# M2 data output contract

**Status: Approved by M1 (Tech Lead) (`m1-cleaning-policy-approved-v1`). Implemented in `clv_core/` and verified against PostgreSQL Schema v2.**

The source pipeline writes CSV analysis artifacts and JSON files for the M3 importer into `data-pipeline/exports/`. Dates use ISO `YYYY-MM-DD`; monetary values are numeric GBP amounts rounded to two decimals in tabular exports. Source customer IDs are emitted as strings in the JSON handoff without fabricating `CUST-XXXX` identifiers. Each run records the approved `policy_version` (`m1-cleaning-policy-approved-v1`) and `policy_status` (`approved`).

## Files

| File | Grain / purpose |
|---|---|
| `customer_metrics.csv` | One eligible customer at the dashboard prediction cutoff, with historical measures. |
| `predictions.csv` | One eligible customer at the same cutoff, with forecast, horizon, currency, model version, and generation date. |
| `backtest_predictions.csv` | Customer-level actual and predicted outcomes for the untouched test cutoff. |
| `model_evaluation.csv` | Overall fixed validation/test metrics for each model and baseline. |
| `model_evaluation_segments.csv` | Validation/test errors by recency and frequency bucket. |
| `rolling_origin_predictions.csv` | Customer outcomes and predictions for supplementary windows, with training-cutoff provenance. |
| `rolling_origin_evaluation.csv` | Metrics per rolling window, kept outside the current importer schema. |
| `rolling_origin_summary.csv` | Mean and population standard deviation across windows for MAE, RMSE, and bias. |
| `decile_gains.csv` | Cumulative signed-revenue capture and lift by ranked forecast decile. Ratios are N/A when total signed revenue is not positive. |
| `cleaning_sensitivity.csv` | Primary-policy results and one-at-a-time alternatives excluding negative quantities or within-sheet exact duplicates. |
| `feature_importance.csv` | Random Forest feature importances for the final fitted model. |
| `model_run.json` | Dataset/model/policy provenance, cutoffs, sample counts, target definition, and limitations. |
| `model_evaluation_report.md` | Human-readable measured validation/test results and limitations. |
| `customers_metrics.json` | JSON customer records accepted by the implemented M3 importer. |
| `predictions_90d.json` | JSON model-run metadata and customer forecasts for the M3 importer. |
| `model_evaluation.json` | JSON validation/test metrics for the M3 importer. |

## CSV fields

`customer_metrics.csv` includes `customer_id`, `cutoff_date`, first/last purchase dates, `recency_days`, `tenure_days`, `frequency`, `sales_revenue`, `return_revenue`, `net_revenue`, `avg_order_value`, trailing 90/180-day net revenue, and `currency`.

`predictions.csv` includes `customer_id`, `cutoff_date`, `horizon_days`, `predicted_net_revenue_90d`, `baseline_net_revenue_90d`, `currency`, `model_version`, `policy_version`, and `generated_on`.

## M3 JSON mapping

- `customer_id`: source UCI ID converted to a string; no synthetic customer attributes are created.
- `snapshot_date`: `cutoff_date`.
- `frequency` and `total_orders`: count of distinct non-cancellation invoices.
- `recency_days`: days from the last qualifying purchase to cutoff.
- `monetary_value`: `avg_order_value` from the historical sales invoices.
- `historical_revenue`: signed `net_revenue`.
- `predicted_90d_revenue`: signed `predicted_net_revenue_90d`.
- `signed_90d_forecast`: signed `predicted_net_revenue_90d`; negative values are valid.
- `cutoff`, `horizon`, `run_id`: forecast cutoff date, horizon days, and stable run identifier.
- `predicted_90d_revenue`: compatibility alias retained for the current backend importer until its schema is migrated.
- `model_run_id`: same stable ID as `run_id`; derived from model/policy versions, cutoff, data hash, seed, and source code commit.
- `confidence_low`, `confidence_high`, names, email, company, churn risk, churn probability, and predicted order counts are omitted because this pipeline does not calculate them.
- Evaluation JSON contains validation/test MAE, RMSE, bias, zero-spend share, and sample count for the Random Forest and each baseline. The pipeline compares the Random Forest with previous-90-day revenue, historical daily rate, and a zero-revenue prediction.
- Rolling-origin CSVs are analysis artifacts and are not sent through the current M3 importer, which accepts only `train`, `validation`, and `test` split names.
- The fixed evaluation also compares Gradient Boosting and an exploratory two-step buy/spend candidate. Random Forest remains the production model until the team approves a selection rule.
- `model_run.json` and the handoff run metadata record `seed`, `code_commit`, `data_hash`, and whether tracked code files were modified at run time.
- `policy_status` is set to `approved` under `m1-cleaning-policy-approved-v1`; the historical UCI batch snapshot remains clearly timestamped so offline baseline artifacts are never mistaken for live tenant data.

## Import behavior and remaining approvals

The implemented importer accepts finite signed `monetary_value`, `historical_revenue`, evaluation metrics, and `predicted_90d_revenue`; values are rounded to cents at persistence. The database columns are signed numeric fields. The importer validates all three artifacts before committing and supports `--dry-run`; exact repeat imports are idempotent, while changes to a published snapshot, run, prediction, or evaluation record fail and roll back. New model outputs must use a new `model_run_id`.

Unavailable names, email, company, status, segment, churn risk, churn probability, confidence intervals, and predicted order counts remain null/omitted; they are not inferred by this pipeline. When an existing customer record already has profile attributes from another source, a null M2 field leaves that existing value untouched.

The cleaning policy (`m1-cleaning-policy-approved-v1`), shared `clv_core/` engine, and PostgreSQL Schema v2 import path are approved and verified by automated tests against a real PostgreSQL instance. Note: existing historical baseline numbers in `data-pipeline/exports/` are historical UCI Online Retail II artifacts and should be regenerated whenever updating the source workbook.
