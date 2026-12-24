# Model card: 90-day net-revenue forecast

**Status:** Approved (`m1-cleaning-policy-approved-v1`) for academic & SMB workspace analytics. Checked-in historical UCI figures remain labeled with their original run metadata.

## Summary

The M2 offline pipeline estimates a customer's signed net revenue during the 90 days after a historical cutoff. It compares a Random Forest production forecast with a Gradient Boosting regressor, an exploratory two-step buy/spend model, and three simple references: previous-90-day revenue, historical daily revenue rate, and zero revenue. Revenue is measured in GBP for the UCI Online Retail II data and is a revenue proxy, not profit or lifetime value.

## Intended use

- Academic demonstration and historical analysis of customer-level revenue forecasting.
- Compare model errors with simple baselines on time-ordered data.
- Report how much signed target revenue appears in the highest-ranked forecast deciles when total signed target revenue is positive.
- Explain that estimates have uncertainty and may be poor for individual customers.

## Not intended for

- Treating the forecast as lifetime value, profit, churn probability, or causal evidence that a campaign will work.
- Automated credit, pricing, employment, eligibility, or other decisions with material effects on people.
- Forecasting customers with no qualifying purchase history before the cutoff.
- Comparing monetary amounts across currencies or datasets without a documented harmonization method.

## Data and target

- Source: UCI Online Retail II, an historical UK online-retail transaction workbook, licensed CC BY 4.0. See the attribution and source-row policy in `data_policy.md`.
- Unit of prediction: one eligible source customer at one cutoff date.
- Target: signed sales and cancellation line revenue during `[cutoff, cutoff + 90 days)`.
- Features: customer history strictly before the cutoff. Future target-window rows are not features.
- Customers with no qualifying purchase before the cutoff are outside the prediction population. Eligible customers with no target-window revenue remain in evaluation with a zero target.
- The cleaning policy is approved (`m1-cleaning-policy-approved-v1`) and shared via `clv_core/` across the offline pipeline and live backend API. It defines explicit rules for missing customer IDs, cancellation invoices, non-product codes, duplicates, and non-positive prices.

## Model and evaluation

- **Offline UCI benchmark (`ml/data/exports/`, `m2-rf-v2`):** scikit-learn `RandomForestRegressor` (fixed random seed `42`, `200` trees, minimum leaf size `5`), compared against `GradientBoostingRegressor` (Huber loss), `TwoStepBuySpend`, and three naive baselines (`baseline_prev90`, `baseline_rate`, `baseline_zero`).
- **Live upload trainer (`clv_core/models.py`, `train_and_predict_clv`):** For uploads with enough history for `train → validation → test`, trains and scores **`GradientBoostingRegressor` (Huber loss)**, **`RandomForestRegressor` (temporally tuned)**, and **`BGNBD_GammaGamma`** (`BGNBDModel`) strictly on `train → validation`, selects the winner by **`validation.MAE`** (never touching `test`), evaluates all candidates and naive baselines on the untouched `test` cohort, and calibrates symmetric **split-conformal 80% prediction intervals** (`split_conformal_80`) strictly on `validation` residuals before refitting the winner on all labelled cohorts. Short histories fall back to `single_split_rf` (no validation-based switching) or `run_rate_short_history`.
- Evaluation: fixed train/validation/test and non-overlapping 90-day rolling-origin windows. Training labels are available only if their complete target period ends by that evaluation cutoff.
- Gains/lift: cumulative decile gains and lift are undefined when total signed revenue is not positive; the report writes N/A instead of a misleading ratio.
- The historical UCI `ml/data/exports/` snapshot remains labeled `m2-rf-v2` (`RandomForestRegressor`) until regenerated locally from `online_retail_II.xlsx`.

## Limitations and risks

- This historical dataset represents one retailer and cannot establish generalization to other retailers or current market conditions.
- Returns can produce negative targets and predictions. They are intentionally not clipped.
- Large customers can dominate absolute errors; report MAE and RMSE together and inspect segment results.
- The policy, business meaning of signed net revenue, and suitable acceptance threshold require team review.
- This is a historical dataset with no cost/profit data and no customer contact or demographic data.

## Before any wider use

1. Keep the checked-in UCI historical outputs clearly distinguished from user-uploaded store datasets.
2. Rerun from the unchanged local workbook and review all generated reports and exports.
3. Review the negative-quantity and within-sheet-duplicate sensitivity runs.
4. Document the intended deployment, data retention, access controls, and deletion behavior before processing any private customer data.

## Source and reproducibility

Use the commands in `ml/README.md`. Keep the original workbook and processed source rows out of Git. The pipeline writes run metadata and evaluation outputs under `ml/data/exports/`; generated results should be reviewed before they are shared or imported.
