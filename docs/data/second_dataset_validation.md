# Second Dataset Cross-Business Validation (`F-46`)

To verify that `clv_core` cleaning, leakage-free RFM feature snapshots, prediction intervals, and benchmarks work cleanly outside the UK `Online Retail II` workbook, `data-pipeline/validate_second_dataset.py` generates and evaluates a **synthetic** **EU B2B Specialty Store (EUR)** stress-test dataset (`np.random.default_rng(109)`, `2,043` transactions across `120` buyers in Germany, France, and the Netherlands, including signed returns).

> **Note:** This validation uses deterministically generated synthetic data rather than a second real-world shop export. If your capstone evaluation requires a second real public business dataset, supply an external licensed CSV and run `clv_core` against it locally.

## Run an independent evaluation

Keep the source outside Git. Follow [data policy](data_policy.md) before using private data. Obtain authorization, document source, currency, observation dates and license, and remove direct identifiers. Use a complete UTF-8 single-currency CSV with stable pseudonymous customer IDs, ISO transaction dates, invoice references and signed line totals. Include refunds. Aim for two years of continuous records and at least 20 repeat buyers per period. Verify date coverage independently, including days with no purchases.

Save this JSON locally as mapping.json, changing the values to match the actual headers.

```json
{
  "customerId": "buyer_id",
  "invoiceDate": "order_dt",
  "invoiceId": "order_ref",
  "amountMode": "line_total",
  "amountColumn": "net_eur",
  "countryColumn": "market"
}
```

Omit countryColumn if unavailable. From the repository root run

```sh
python data-pipeline/validate_second_dataset.py --input /private/shop.csv --mapping /private/mapping.json
python data-pipeline/validate_second_dataset.py
python data-pipeline/rerun_local.py --input data/raw/online_retail_II.xlsx
```

The first command reports aggregate results in source units. An external input alone cannot prove independent provenance. Record sample counts, held-out errors against each baseline, interval coverage, rank and limitations. Missing metrics provide no evidence of generalization. The second command uses synthetic data only. The third regenerates the separate historical UCI benchmark under data-pipeline/exports/.

## Rolling evaluation

Before validation, the shared model uses up to four consecutive 90-day cohorts with at least 30 days of prior history. The first supplies training labels. Each later fold refits a fixed forest on all previous eligible cohorts (20 training rows minimum) and scores at least 15 customers. Training targets end before the first evaluation transaction. The displayed date is the exclusive training cutoff and inclusive forecast start. End dates are exclusive. Compare MAE with prior 90-day signed revenue, RMSE with MAE for large errors, and signed bias with zero. Positive bias means overprediction. The subsequent validation row is used for tuning. The final test is held out from selection. Older saved runs may show just two rows.
