# Model card: 90-day net-revenue forecast

**Status:** Draft for team review. The source-row policy and output contract remain proposed; this card does not approve them.

## Summary

The M2 offline pipeline fits a Random Forest regressor to estimate a customer's signed net revenue during the 90 days after a historical cutoff. It compares the model with three simple references: previous-90-day revenue, historical daily revenue rate, and a zero-revenue prediction. Revenue is measured in GBP for the UCI Online Retail II data.

## Intended use

- Academic demonstration and historical analysis of customer-level revenue forecasting.
- Compare model errors with simple baselines on time-ordered data.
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
- The cleaning policy is proposed and needs M1/M3 approval. It includes rules for missing customer IDs, cancellation invoices, non-product codes, duplicates, and non-positive prices.

## Model and evaluation

- Model: scikit-learn `RandomForestRegressor`, fixed random seed, 200 trees, minimum leaf size 5.
- The fixed importer evaluation uses time-ordered train, validation, and one final test cutoff. The pipeline also computes supplementary rolling-origin evaluation over three non-overlapping 90-day target windows, fitting only on labels available by each cutoff.
- Existing committed measurements are documented in `model_evaluation_report.md`. They predate the zero-baseline and rolling-origin additions; rerun the pipeline with the local source workbook before reporting updated results.
- Do not claim the Random Forest is best on every metric: the existing final test report shows different winners for MAE and RMSE among the model and then-included baselines.

## Limitations and risks

- A single historical test window cannot establish performance across seasons, retailers, or current market conditions.
- Returns can produce negative targets and predictions. They are intentionally not clipped.
- Large customers can dominate absolute errors; report MAE and RMSE together and inspect segment results.
- The policy, business meaning of signed net revenue, and suitable acceptance threshold require team review.
- This is a historical dataset with no cost/profit data and no customer contact or demographic data.

## Before any wider use

1. Get M1/M3 approval for the cleaning policy, target definition, and handoff fields.
2. Rerun from the original workbook and review all generated reports and exports.
3. Add multiple non-overlapping time test windows and compare every model with all baselines.
4. Document the intended deployment, data retention, access controls, and deletion behavior before processing private customer data.

## Source and reproducibility

Use the commands in `data-pipeline/README.md`. Keep the original workbook and processed source rows out of Git. The pipeline writes run metadata and evaluation outputs under `data-pipeline/exports/`; generated results should be reviewed before they are shared or imported.
