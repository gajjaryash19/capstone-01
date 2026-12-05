# M2 data output contract

**Status: Proposed. M2, M3, and M1 must approve the field mapping before database import.**

The source pipeline writes CSV analysis artifacts and JSON files for the M3 importer into `data-pipeline/exports/`. Dates use ISO `YYYY-MM-DD`; monetary values are numeric GBP amounts rounded to two decimals in tabular exports. Source customer IDs are emitted as strings in the JSON handoff without fabricating `CUST-XXXX` identifiers. Each run records the proposed policy version and status until M1/M3 approve it.

## Files

| File | Grain / purpose |
|---|---|
| `customer_metrics.csv` | One eligible customer at the dashboard prediction cutoff, with historical measures. |
| `predictions.csv` | One eligible customer at the same cutoff, with forecast, horizon, currency, model version, and generation date. |
| `backtest_predictions.csv` | Customer-level actual and predicted outcomes for the untouched test cutoff. |
| `model_evaluation.csv` | Overall validation/test metrics for each model and baseline. |
| `model_evaluation_segments.csv` | Validation/test errors by recency and frequency bucket. |
| `feature_importance.csv` | Random Forest feature importances for the final fitted model. |
| `model_run.json` | Dataset/model/policy provenance, cutoffs, sample counts, target definition, and limitations. |
| `model_evaluation_report.md` | Human-readable measured validation/test results and limitations. |
| `customers_metrics.json` | JSON customer records accepted by the M3 importer, subject to signed-value validation changes. |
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
- `model_run_id`: stable identifier derived from model version, policy version, and prediction cutoff.
- `country`, `status`, `segment`, and `churn_risk` are present as `null`; they are not inferred. `confidence_low`, `confidence_high`, names, email, company, churn probability, and predicted order counts are omitted because this pipeline does not calculate them.
- Evaluation JSON contains validation/test MAE, RMSE, bias, zero-spend share, and sample count for the Random Forest and each baseline.

## Blocking integration issue

The importer in the supplied M3 snapshot validates `monetary_value`, `historical_revenue`, and `predicted_90d_revenue` as nonnegative. Those values can legitimately be negative under the proposed policy. M3 must update and test those validations (and confirm database constraints) before importing signed outputs. M2 must not alter or hide negative results to bypass that mismatch.

The M3 schema also supplies defaults such as `status="active"`, `segment="Standard"`, and `churn_risk="low"`, although this pipeline does not calculate those fields. Passing null for status is currently converted back to `active` by the importer. M3 should remove these inferred defaults or explicitly agree on defensible derivation rules before importing M2 records.

The unique prediction identity should include customer ID, cutoff/model-run ID, and model version. Re-importing the same artifact should update or report the same run according to M3's approved idempotency behavior; it must not duplicate predictions.
