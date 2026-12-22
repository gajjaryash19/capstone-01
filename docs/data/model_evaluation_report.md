# Model evaluation report

**Status:** Measured on the supplied UCI workbook under the approved M1 cleaning policy; see `docs/data/model_card.md` for scope and limitations.

Source: Chen, D. (2012), *Online Retail II*, UCI Machine Learning Repository, DOI https://doi.org/10.24432/C5CG6D, CC BY 4.0. Currency: GBP.

- Model: `RandomForestRegressor` (`m2-rf-v2`)
- Candidate models: RandomForestRegressor, GradientBoostingRegressor, TwoStepBuySpend
- Production forecast model: `RandomForestRegressor`
- Policy: `m1-cleaning-policy-approved-v1`
- Run ID: `m2-rf-v2_3d06a68da0eb2047104e`
- Code commit: `b81e5385e4211ef01261b5b1c38b9716174c58bd` (working tree dirty: `None`)
- Clean data SHA-256: `04e62ac5dc99558dddd7a5036e720226846a1bf9747662262589b904bd0d41b5`
- Random seed: `42`
- Generated: 2026-12-22
- Validation cutoff: 2011-06-01
- Final test cutoff: 2011-09-09
- Dashboard prediction cutoff: 2011-12-10
- Prediction horizon: 90 days

## Measured results

MAE and RMSE are GBP; bias is prediction minus actual in GBP. Zero-spend share is the fraction of targets equal to zero in that split. Revenue forecasts are signed revenue proxies, not profit or lifetime value.
The zero baseline predicts exactly GBP 0 for every customer; it is included as a simple reference, not as a trained model.

| Split | Model | Customers | Zero-spend share | MAE (GBP) | RMSE (GBP) | Bias (GBP) |
|---|---|---:|---:|---:|---:|---:|
| validation | RandomForestRegressor | 4908 | 0.6628 | 273.22 | 1035.72 | -4.19 |
| validation | GradientBoostingRegressor | 4908 | 0.6628 | 258.70 | 1244.98 | -82.67 |
| validation | TwoStepBuySpend | 4908 | 0.6628 | 275.28 | 1242.47 | -40.76 |
| validation | baseline_prev90 | 4908 | 0.6628 | 266.28 | 1119.26 | -3.68 |
| validation | baseline_rate | 4908 | 0.6628 | 353.25 | 955.09 | 184.78 |
| validation | baseline_zero | 4908 | 0.6628 | 332.08 | 2046.17 | -331.26 |
| test | RandomForestRegressor | 5253 | 0.5610 | 386.99 | 1960.91 | -168.50 |
| test | GradientBoostingRegressor | 5253 | 0.5610 | 381.44 | 1944.71 | -238.82 |
| test | TwoStepBuySpend | 5253 | 0.5610 | 383.28 | 1962.64 | -203.79 |
| test | baseline_prev90 | 5253 | 0.5610 | 404.94 | 2070.37 | -181.24 |
| test | baseline_rate | 5253 | 0.5610 | 414.07 | 1885.14 | -35.35 |
| test | baseline_zero | 5253 | 0.5610 | 517.95 | 3119.51 | -516.89 |

## Rolling-origin results

These three 90-day target windows do not overlap. For each window, training uses only labels whose target window had ended by that cutoff. The table reports per-window results; the summary reports mean ± population standard deviation across windows.

| Cutoff | Model | Customers | MAE (GBP) | RMSE (GBP) | Bias (GBP) |
|---|---|---:|---:|---:|---:|
| 2011-03-01 | RandomForestRegressor | 4512 | 311.86 | 848.60 | 117.04 |
| 2011-03-01 | GradientBoostingRegressor | 4512 | 260.28 | 796.89 | -9.89 |
| 2011-03-01 | TwoStepBuySpend | 4512 | 283.40 | 782.69 | 43.41 |
| 2011-03-01 | baseline_prev90 | 4512 | 271.90 | 840.96 | 7.31 |
| 2011-03-01 | baseline_rate | 4512 | 398.55 | 1181.54 | 266.45 |
| 2011-03-01 | baseline_zero | 4512 | 317.96 | 1510.45 | -316.08 |
| 2011-06-01 | RandomForestRegressor | 4908 | 273.22 | 1035.72 | -4.19 |
| 2011-06-01 | GradientBoostingRegressor | 4908 | 258.70 | 1244.98 | -82.67 |
| 2011-06-01 | TwoStepBuySpend | 4908 | 275.28 | 1242.47 | -40.76 |
| 2011-06-01 | baseline_prev90 | 4908 | 266.28 | 1119.26 | -3.68 |
| 2011-06-01 | baseline_rate | 4908 | 353.25 | 955.09 | 184.78 |
| 2011-06-01 | baseline_zero | 4908 | 332.08 | 2046.17 | -331.26 |
| 2011-09-09 | RandomForestRegressor | 5253 | 386.99 | 1960.91 | -168.50 |
| 2011-09-09 | GradientBoostingRegressor | 5253 | 381.44 | 1944.71 | -238.82 |
| 2011-09-09 | TwoStepBuySpend | 5253 | 383.28 | 1962.64 | -203.79 |
| 2011-09-09 | baseline_prev90 | 5253 | 404.94 | 2070.37 | -181.24 |
| 2011-09-09 | baseline_rate | 5253 | 414.07 | 1885.14 | -35.35 |
| 2011-09-09 | baseline_zero | 5253 | 517.95 | 3119.51 | -516.89 |

### Rolling-window mean and spread

| Model | Windows | MAE mean ± SD | RMSE mean ± SD | Bias mean ± SD |
|---|---:|---:|---:|---:|
| RandomForestRegressor | 3 | 324.02 ± 47.24 | 1281.74 ± 486.28 | -18.55 ± 117.01 |
| GradientBoostingRegressor | 3 | 300.14 ± 57.49 | 1328.86 ± 472.33 | -110.46 ± 95.50 |
| TwoStepBuySpend | 3 | 313.99 ± 49.11 | 1329.27 ± 485.61 | -67.05 ± 102.62 |
| baseline_prev90 | 3 | 314.37 ± 64.08 | 1343.53 ± 526.36 | -59.20 ± 86.41 |
| baseline_rate | 3 | 388.62 ± 25.81 | 1340.59 ± 396.00 | 138.63 ± 127.46 |
| baseline_zero | 3 | 389.33 ± 91.13 | 2225.38 ± 669.00 | -388.08 ± 91.30 |

## Gains and lift

Customers are ranked from highest to lowest forecast. At each decile, cumulative revenue capture is the share of total signed 90-day revenue in the highest-ranked customers to that point. Lift divides capture by the cumulative customer share. These ratios are omitted when total signed revenue is not positive, because the ratio is not meaningful for a non-positive denominator.

| Split/window | Model | Top 20% revenue capture | Top 20% lift vs random |
|---|---|---:|---:|
| validation | RandomForestRegressor | 77.3% | 3.86x |
| validation | GradientBoostingRegressor | 78.7% | 3.93x |
| validation | TwoStepBuySpend | 77.8% | 3.89x |
| validation | baseline_prev90 | 75.1% | 3.75x |
| validation | baseline_rate | 78.0% | 3.90x |
| validation | baseline_zero | 48.3% | 2.41x |
| test | RandomForestRegressor | 72.3% | 3.61x |
| test | GradientBoostingRegressor | 72.1% | 3.61x |
| test | TwoStepBuySpend | 72.3% | 3.61x |
| test | baseline_prev90 | 67.9% | 3.39x |
| test | baseline_rate | 71.6% | 3.58x |
| test | baseline_zero | 47.1% | 2.36x |
| rolling_test_2011-03-01 | RandomForestRegressor | 73.1% | 3.65x |
| rolling_test_2011-03-01 | GradientBoostingRegressor | 72.0% | 3.60x |
| rolling_test_2011-03-01 | TwoStepBuySpend | 72.4% | 3.62x |
| rolling_test_2011-03-01 | baseline_prev90 | 68.5% | 3.42x |
| rolling_test_2011-03-01 | baseline_rate | 73.8% | 3.69x |
| rolling_test_2011-03-01 | baseline_zero | 46.1% | 2.30x |
| rolling_test_2011-06-01 | RandomForestRegressor | 77.3% | 3.86x |
| rolling_test_2011-06-01 | GradientBoostingRegressor | 78.7% | 3.93x |
| rolling_test_2011-06-01 | TwoStepBuySpend | 77.8% | 3.89x |
| rolling_test_2011-06-01 | baseline_prev90 | 75.1% | 3.75x |
| rolling_test_2011-06-01 | baseline_rate | 78.0% | 3.90x |
| rolling_test_2011-06-01 | baseline_zero | 48.3% | 2.41x |
| rolling_test_2011-09-09 | RandomForestRegressor | 72.3% | 3.61x |
| rolling_test_2011-09-09 | GradientBoostingRegressor | 72.1% | 3.61x |
| rolling_test_2011-09-09 | TwoStepBuySpend | 72.3% | 3.61x |
| rolling_test_2011-09-09 | baseline_prev90 | 67.9% | 3.39x |
| rolling_test_2011-09-09 | baseline_rate | 71.6% | 3.58x |
| rolling_test_2011-09-09 | baseline_zero | 47.1% | 2.36x |

The full decile table is in `ml/data/exports/decile_gains.csv`.

## Cleaning sensitivity

Each alternate is a one-factor-at-a-time rerun on the fixed final cutoff. Cohort size can change as a rule changes eligibility; compare both metrics and sample counts. The approved policy keeps negative-quantity lines where unit price is positive and retains within-sheet duplicates.

| Scenario | Model | Customers | MAE (GBP) | Δ MAE vs primary | RMSE (GBP) | Δ RMSE vs primary |
|---|---|---:|---:|---:|---:|---:|
| approved_proposed_policy | RandomForestRegressor | 5253 | 386.99 | +0.00 | 1960.91 | +0.00 |
| approved_proposed_policy | GradientBoostingRegressor | 5253 | 381.44 | +0.00 | 1944.71 | +0.00 |
| approved_proposed_policy | TwoStepBuySpend | 5253 | 383.28 | +0.00 | 1962.64 | +0.00 |
| approved_proposed_policy | baseline_prev90 | 5253 | 404.94 | +0.00 | 2070.37 | +0.00 |
| approved_proposed_policy | baseline_rate | 5253 | 414.07 | +0.00 | 1885.14 | +0.00 |
| approved_proposed_policy | baseline_zero | 5253 | 517.95 | +0.00 | 3119.51 | +0.00 |
| exclude_negative_quantity | RandomForestRegressor | 5253 | 397.85 | +10.86 | 2039.82 | +78.91 |
| exclude_negative_quantity | GradientBoostingRegressor | 5253 | 391.62 | +10.18 | 2095.95 | +151.24 |
| exclude_negative_quantity | TwoStepBuySpend | 5253 | 397.84 | +14.56 | 2091.86 | +129.21 |
| exclude_negative_quantity | baseline_prev90 | 5253 | 411.78 | +6.84 | 2127.78 | +57.40 |
| exclude_negative_quantity | baseline_rate | 5253 | 428.17 | +14.10 | 1949.43 | +64.29 |
| exclude_negative_quantity | baseline_zero | 5253 | 532.11 | +14.16 | 3193.26 | +73.75 |
| exclude_within_sheet_duplicates | RandomForestRegressor | 5253 | 383.84 | -3.15 | 1955.28 | -5.63 |
| exclude_within_sheet_duplicates | GradientBoostingRegressor | 5253 | 379.57 | -1.87 | 1967.10 | +22.39 |
| exclude_within_sheet_duplicates | TwoStepBuySpend | 5253 | 379.85 | -3.43 | 1921.91 | -40.73 |
| exclude_within_sheet_duplicates | baseline_prev90 | 5253 | 402.97 | -1.97 | 2069.08 | -1.30 |
| exclude_within_sheet_duplicates | baseline_rate | 5253 | 412.88 | -1.19 | 1884.69 | -0.45 |
| exclude_within_sheet_duplicates | baseline_zero | 5253 | 516.67 | -1.28 | 3120.09 | +0.59 |

## Interpretation and limits

On the fixed final test window, the lowest MAE was from `GradientBoostingRegressor` (381.44 GBP) and the lowest RMSE was from `baseline_rate` (1885.14 GBP). Metric rankings can differ. Reproducible, leakage-free evaluation and honest baseline comparison are the success criteria; no model is expected to beat every baseline on every split.

The model candidates are evaluated for review; Random Forest remains the production forecast until results and a selection rule are approved. The two-step model estimates purchase probability multiplied by signed revenue conditional on a purchase. Segments and churn labels, where present in the application, are rule-based rather than trained AI predictions.

The forecasts are for one historical retailer and do not prove marketing impact. Customers first purchasing after a cutoff are outside that cutoff's prediction cohort. The approved cleaning policy applies to this benchmark.
