# M2 model evaluation report

**Status:** Historical baseline snapshot from the earlier `m2-rf-v1` pipeline (generated under the prior `m2-cleaning-policy-proposed-v1` draft before `clv_core/` and `m1-cleaning-policy-approved-v1`). Rerun `data-pipeline/modeling.py` with the source workbook to regenerate figures under the approved policy.

Source: Chen, D. (2012), *Online Retail II*, UCI Machine Learning Repository, DOI https://doi.org/10.24432/C5CG6D, CC BY 4.0. Currency: GBP.

- Model: `RandomForestRegressor` (`m2-rf-v1`)
- Policy: `m2-cleaning-policy-proposed-v1`
- Generated: 2026-12-16
- Validation cutoff: 2011-06-01
- Final test cutoff: 2011-09-09
- Dashboard prediction cutoff: 2011-12-10
- Prediction horizon: 90 days

## Measured results

MAE and RMSE are GBP; bias is prediction minus actual in GBP. Zero-spend share is the fraction of targets equal to zero in that split.
The zero baseline predicts exactly GBP 0 for every customer; it is included as a simple reference, not as a trained model.

| Split | Model | Customers | Zero-spend share | MAE (GBP) | RMSE (GBP) | Bias (GBP) |
|---|---|---:|---:|---:|---:|---:|
| validation | RandomForestRegressor | 4908 | 0.6628 | 272.59 | 1043.69 | -7.05 |
| validation | baseline_prev90 | 4908 | 0.6628 | 265.75 | 1118.53 | -3.74 |
| validation | baseline_rate | 4908 | 0.6628 | 351.71 | 954.17 | 183.43 |
| validation | baseline_zero | 4908 | 0.6628 | 331.44 | 2044.80 | -330.62 |
| test | RandomForestRegressor | 5253 | 0.5610 | 382.65 | 1935.87 | -168.39 |
| test | baseline_prev90 | 5253 | 0.5610 | 402.97 | 2069.08 | -180.64 |
| test | baseline_rate | 5253 | 0.5610 | 412.87 | 1884.69 | -35.72 |
| test | baseline_zero | 5253 | 0.5610 | 516.67 | 3120.09 | -515.59 |

## Interpretation and limits

On the final test window, the lowest MAE was from `RandomForestRegressor` (382.65 GBP) and the lowest RMSE was from `baseline_rate` (1884.69 GBP). Metric rankings can differ; use the measured values rather than an accuracy percentage.

The final test is one historical window from September to December 2011 and may reflect seasonal behavior. The forecasts estimate signed revenue, not profit or causal campaign impact. Customers first purchasing after a cutoff are not forecast at that cutoff.

The historical workbook policy (`m2-cleaning-policy-proposed-v1`) has since been reviewed and approved as `m1-cleaning-policy-approved-v1` in `docs/data/data_policy.md` and `clv_core/config.py`, and M3 now accepts signed net revenue and negative predictions (`output_contract.md`).
