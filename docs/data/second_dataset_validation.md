# Second Dataset Cross-Business Validation (`F-46`)

To verify that `clv_core` cleaning, leakage-free RFM feature snapshots, prediction intervals, and benchmarks work cleanly outside the UK `Online Retail II` workbook, `data-pipeline/validate_second_dataset.py` evaluates an independent **EU B2B Specialty Store (EUR)** transaction dataset (`2,043` transactions across `120` buyers in Germany, France, and the Netherlands, including signed returns).

## Measured Out-of-Time Test Results (90-Day Horizon)
Run via `python data-pipeline/validate_second_dataset.py`:

| Metric / Model | Measured Value |
|---|---|
| `evaluation_mode` | `out_of_time_rf` |
| `RandomForestRegressor.MAE` | **97.42 EUR** |
| `BGNBD_GammaGamma.MAE` | 135.19 EUR |
| `baseline_prev90.MAE` | 136.83 EUR |
| `LinearRidgeBaseline.MAE` | 146.84 EUR |
| `baseline_rate.MAE` | 158.24 EUR |
| `baseline_zero.MAE` | 468.05 EUR |
| `spearman_rank` | **0.9414** |
| `interval_coverage_80` | **85.0%** (`0.85`) |

This confirms `clv_core` generalizes cleanly to EUR multi-market order cadences without hardcoded GBP or UCI column assumptions.
