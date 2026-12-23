# Week 200607 intake decision

**E. Incompatible with the current model.** The supplied transactions_200607.csv also fails the history requirement independently. No candidate was trained on the file. Its transactions remain outside every training history.

## File and scope

The 23 December 2026 scan used only the supplied comma-delimited file. It decoded as UTF-8 with 22 headers on the first line and 250,546 data lines. The raw SHA-256 was `3459de699e984c7304fb4b5b99c23dea9d9b4445cb75d3b7a4d47f5c95755635`. The [source assessment](second_dataset_validation.md) identifies the sample as simulated. The earlier experiment excluded this week. No previously used weeks were reimported.

| Field | Finding | Decision |
|---|---|---|
| CUST_CODE | 17,243 distinct nonblank codes. 48,335 lines have no code. | Preserve strings and exclude missing buyers. |
| SHOP_DATE | All dates parse as YYYYMMDD. Seven dates from 10 to 16 April 2006. | No full future window. |
| BASKET_ID | Every line has the same scientific notation value, 9.941E+14. | Original basket keys and order counts cannot be recovered. |
| PROD_CODE | 3,809 distinct product codes. | Product lines cannot establish invoice boundaries. |
| QUANTITY | Range 1 to 275. The 99th percentile is 6. | No trimming. |
| SFNND | Numeric values from 0.01 to 1,397.64. The 99th percentile is 11.73. | Damaged header. Neither revenue nor unit price is confirmed. |
| STORE_CODE | 748 locations. 2,833 buyer codes occur at multiple locations. | Confirm identity scope before pooling. |
| Currency | No declared currency or identifying symbols. | No conversion or GBP assumption. |

The only blank fields were CUST_CODE, seg_1 (48,335 each) and seg_2 (75,499). Of the identified buyers, 6,892 appeared on multiple dates. That count does not establish repeat-order frequency. The file's 15 exact repeated lines could be legitimate purchases. None were removed as duplicates.

## Daily source volume

Each block represents approximately 2,000 product lines.

```text
10 Apr   ##################   35,989
11 Apr   ##################   35,046
12 Apr   ##################   35,183
13 Apr   ##################   35,567
14 Apr   ##################   35,922
15 Apr   ##################   36,183
16 Apr   ##################   36,656
```

The rejection ledger assigns one primary reason per row. Missing customer IDs account for 48,335 lines. Invalid invoice IDs account for the remaining 202,211. This reconciles to 250,546 rejected, zero accepted and zero training observations added. All rows have the invoice defect, including those already excluded for missing buyers. No signed total, refund count, cancellation count or post-cleaning distribution can be established. Replaying the file returned the existing registry entry and zero new lines.

## Model decision

The [previous UCI benchmark](model_evaluation_report.md) used 806,150 cleaned product lines. The run recorded 12,050 training snapshots, 4,908 validation snapshots and 5,253 test customers. It forecast 5,852 customers. The following are historical references only. R² and Spearman were calculated from the rounded backtest_predictions.csv columns.

| Metric | Previous UCI forest | New candidate | Change | Result |
|---|---:|---:|---:|---|
| MAE, GBP | 386.99 | N/A | N/A | No comparable labels |
| RMSE, GBP | 1,960.91 | N/A | N/A | No comparable labels |
| R² | 0.5937 | N/A | N/A | No comparable labels |
| Mean bias, GBP | -168.50 | N/A | N/A | No comparable labels |
| Spearman | 0.5191 | N/A | N/A | No comparable labels |
| Top fifth revenue capture | 72.3% | N/A | N/A | No comparable labels |

No usable invoice history means no reliable RFM features. Grocery purchases and the UCI retailer also have different business contexts. Distribution shift in monetary features, overfitting, model lift, segment performance and interval coverage cannot be assessed for this week. Synthetic pipeline tests are excluded from this comparison.

Retain the existing m2-rf-v2 Random Forest. Obtain a lossless basket export, a verified signed line amount and currency, confirmed identifier scope and continuous history before using the [private intake workflow](dataset_intake.md). A continuous range of at least 301 calendar dates and enough repeat buyers is needed for this workflow. Correcting seven days alone would still leave the file unsuitable.
