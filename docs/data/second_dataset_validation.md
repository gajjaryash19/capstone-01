# Second Dataset Cross-Business Validation (`F-46`)

To verify that `clv_core` cleaning, leakage-free RFM feature snapshots, prediction intervals, and benchmarks work cleanly outside the UK `Online Retail II` workbook, `ml/src/validate_second_dataset.py` generates and evaluates a **synthetic** **EU B2B Specialty Store (EUR)** stress-test dataset (`np.random.default_rng(109)`, `2,043` transactions across `120` buyers in Germany, France, and the Netherlands, including signed returns).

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
python ml/src/validate_second_dataset.py --input /private/shop.csv --mapping /private/mapping.json
python ml/src/validate_second_dataset.py
python ml/src/rerun_local.py --input data/raw/online_retail_II.xlsx
```

The first command reports aggregate results in source units. An external input alone cannot prove independent provenance. Record sample counts, held-out errors against each baseline, interval coverage, rank and limitations. Missing metrics provide no evidence of generalization. The second command uses synthetic data only. The third regenerates the separate historical UCI benchmark under ml/data/exports/.

## Simulated grocery sample, 22 December 2026

[dunnhumby Source Files](https://www.dunnhumby.com/source-files/) describes Let's Get Sort-of-Real as simulated till data. The local 50K sample supports a second stress test. F-46 still needs a real independent business. The validator records `generated`, `declared_synthetic` or `external_unverified` as provenance. An external CSV with `synthetic=false` has no verified real-world status.

The local copy of week 200607 has a damaged SPEND header and the same scientific-notation basket ID on all 250,546 lines. Exclude that file in its entirety. Leave the originals unchanged. For the other 116 weeks, read CUST_CODE and BASKET_ID as strings, omit blank buyers and keep every line for each customer where `zlib.crc32(code.encode("utf-8")) % 200 == 0`. This samples buyers consistently across weeks. Convert SHOP_DATE from YYYYMMDD to ISO dates. Map CUST_CODE, SHOP_DATE, BASKET_ID and SPEND to customer, date, invoice and line total respectively. Keep signed values in source units.

```sh
python ml/src/validate_second_dataset.py --input /private/sample.csv --mapping /private/map.json --synthetic-input
```

The subset covers all 812 dates from 17 April 2006 through 6 July 2008. It contains 247 identified buyers, 19,173 baskets and 137,805 lines before cleaning. The pipeline retained 134,709 lines. In the 90-day holdout starting 8 April 2008, the historical rate had the lowest MAE at 37.05, followed by BG/NBD with Gamma-Gamma at 38.75, Random Forest at 53.70, previous 90 days at 60.21, Ridge at 73.75 and zero at 121.76. Spearman rank correlation was 0.8531. The nominal 80% intervals covered only 63.56% of observations. Treat those ranges as undercalibrated for this simulation. No model selection or calibration used the test results.

## Rolling evaluation

Before validation, the shared model uses up to four consecutive 90-day cohorts with at least 30 days of prior history. The first supplies training labels. Each later fold refits a fixed forest on all previous eligible cohorts (20 training rows minimum) and scores at least 15 customers. Training targets end before the first evaluation transaction. The displayed date is the exclusive training cutoff and inclusive forecast start. End dates are exclusive. Compare MAE with prior 90-day signed revenue, RMSE with MAE for large errors, and signed bias with zero. Positive bias means overprediction. The subsequent validation row is used for tuning. The final test is held out from selection. Older saved runs may show just two rows.
