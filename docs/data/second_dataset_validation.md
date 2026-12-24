# Second Dataset Cross-Business Validation (`F-46`)

To verify that `clv_core` cleaning, leakage-free RFM feature snapshots, prediction intervals, and benchmarks work cleanly outside the UK `Online Retail II` workbook, `ml/src/validate_second_dataset.py` generates and evaluates a **synthetic** **EU B2B Specialty Store (EUR)** stress-test dataset (`np.random.default_rng(109)`, `2,043` transactions across `120` buyers in Germany, France, and the Netherlands, including signed returns).

> **Note:** The default script uses deterministically generated synthetic data. Below we also record two independent, real public 50K+ customer retail stress tests (`hm_54k` and `avs_52k`), kept strictly isolated from the UCI `m2-rf-v2` model.

## Run an independent evaluation

Keep the source outside Git. Follow [data policy](data_policy.md) before using private data. Obtain authorization, document source, currency, observation dates and license, and remove direct identifiers. Use a complete UTF-8 single-currency CSV with stable pseudonymous customer IDs, ISO transaction dates, invoice references and signed line totals. Include refunds. Aim for two years of continuous records and at least 20 repeat buyers per period. Verify date coverage independently, including days with no purchases.

Save this JSON locally as `mapping.json`, changing the values to match the actual headers.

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

Omit `countryColumn` if unavailable. From the repository root run:

```sh
python ml/src/validate_second_dataset.py --input /private/shop.csv --mapping /private/mapping.json
python ml/src/validate_second_dataset.py
python ml/src/rerun_local.py --input data/raw/online_retail_II.xlsx
```

The first command reports aggregate results in source units. An external input alone cannot prove independent provenance. Record sample counts, held-out errors against each baseline, interval coverage, rank and limitations. Missing metrics provide no evidence of generalization. The second command uses synthetic data only. The third regenerates the separate historical UCI benchmark under `ml/data/exports/`.

## Real public 50K+ customer benchmarks, 23–24 December 2026

Both public datasets below were downloaded locally under gitignored `ml/data/raw/external/` and evaluated **independently** from each other and from UCI Online Retail II (`m2-rf-v2`). No cross-business transactions were pooled. All private reports, `.joblib` bundles, and SQLite registry entries remain under gitignored `ml/data/processed/retraining/`.

### 1. H&M Personalized Fashion Recommendations (`hm_54k` — 54,431 real customers)

- **Scope:** `31,788,324` raw purchase rows (`1,362,281` unique customers, `734` continuous calendar days from `2018-09-20` to `2020-09-22`, `0` missing days, `0` nulls). Deterministic sample `zlib.crc32(customer_id) % 25 == 0` retains **54,431 real customers** (`36,627` repeat = `67.3%`), `366,024` orders, and `1,272,872` raw lines.
- **Caveats (why `F-46` remains open):** Raw prices are anonymized/normalized (scaled `× 1000` into dimensionless index points, **not** a verified currency), there are **no refunds/returns** (`0` negative lines), and order IDs are derived from `(customer_id, t_dat, sales_channel_id)`.
- **`ml/src/retrain.py` isolated intake check (`hm_fashion_real_sample`):** Batch 1 (`5,171` buyers, `112,474` lines, `2018-09-20`..`2020-06-24`) → Batch 2 (`+14,728` new lines, `5,444` total buyers, `0` overlaps, `2020-06-25`..`2020-09-22`). Matched holdout RF MAE moved `79.69 → 79.48` (`+0.26%`), RMSE `154.96 → 156.59` (`-1.05%`); prior version retained. Replay returned `replay: "file_hash"` with `0` new rows. Nominal 80% interval coverage was `83.95%`.
- **Untouched final holdout (`2020-06-25`, `n = 51,549`, `zero_spend_share = 65.5%`, dimensionless index points):**

| Model | MAE | RMSE | Bias | R² | Spearman | Top 20% Capture |
|---|---:|---:|---:|---:|---:|---:|
| `GradientBoostingRegressor` (Huber) | **69.87** | 149.89 | -8.43 | 0.3811 | **0.5569** | **65.2%** |
| `baseline_zero` | 72.92 | 204.00 | -72.92 | -0.1465 | — | 39.1% |
| `TwoStepBuySpend` | 76.28 | **147.57** | +8.22 | **0.4001** | 0.5399 | 65.0% |
| `LinearRidgeBaseline` | 76.69 | 149.68 | +9.11 | 0.3828 | 0.4904 | 64.3% |
| `BGNBD_GammaGamma` | 78.42 | 152.75 | +14.81 | 0.3572 | 0.5283 | 64.3% |
| `RandomForestRegressor` | 83.64 | 154.44 | +25.70 | 0.3429 | 0.5312 | 63.2% |
| `baseline_prev90` | 88.43 | 202.68 | +16.63 | -0.1317 | 0.4467 | 57.0% |
| `baseline_rate` | 96.08 | 172.07 | +42.53 | 0.1844 | 0.4817 | 62.2% |

- **6-window expanding rolling-origin mean (`2019-04-02` to `2020-06-25`):** `GradientBoostingRegressor` won **5 of 6 windows** (mean MAE **`92.08 ± 20.62`**, mean RMSE **`179.00`**) vs `TwoStepBuySpend` (`97.13 ± 20.34`, RMSE `179.48`), `BGNBD_GammaGamma` (`97.61 ± 16.80`, 1 win), `baseline_prev90` (`105.30 ± 19.10`), `RandomForestRegressor` (`110.42 ± 26.52`), and `baseline_rate` (`117.82 ± 17.64`).
- **Customer-count scaling curve (fixed test `n = 51,549`):** `5K` training buyers → RF MAE `82.29` (RMSE `156.01`), `15K` → `83.10` (`154.36`), `30K` → `82.23` (`153.40`), `47.5K` → `83.79` (`154.65`). Scaling beyond ~15–30K buyers mainly tightened confidence intervals rather than reducing MAE; model family choice mattered far more.

### 2. Acquire Valued Shoppers Challenge (`avs_52k` — 51,942 real customers, scale & returns stress test)

- **Scope:** `349,655,789` raw lines (`311,541` buyers, `134` chains, `514` continuous days from `2012-03-02` to `2013-07-28`, `0` nulls, **`8,115,002` negative return lines = `2.32%`**). Sample `zlib.crc32(str(id)) % 6 == 0` retains **51,942 customers** (`51,892` repeat) and `5,151,659` order/return groups (`740,440` negative return groups).
- **Critical limitations (do not use for final holdout accuracy claims):** Each shopper's history ends right after their competition offer date, creating severe right-censoring in Q2 2013 (`zero_spend_share` jumped from `0.4%` at `2013-01-30` to `53.2%` at `2013-04-30`; mean target fell `930.71 → 256.49`). Extreme `purchaseamount` outliers also inflated squared-error tree RMSE (`3,463–9,588`). No native invoice ID or currency label is provided.
- **Role:** Confirms streaming ingestion, signed-return handling (`C-` prefix preservation), and duplicate/replay blocking at 350M-row scale (`ml/src/retrain.py` store `avs_shoppers_real_sample`: Batch 1 `504,510` rows → Batch 2 `+30,097` rows, replay `0` new rows).

## Model selection & 80% interval calibration study (`hm_54k`, `n = 51,549`)

Because `GradientBoostingRegressor` (Huber loss) achieved the lowest MAE on **both** real high-zero-spend datasets (`UCI Online Retail II`: `381.44` vs RF `386.99`; `H&M 54K`: `69.87` vs RF `83.64`), we benchmarked interval-calibration strategies strictly on `train → validation` before scoring the untouched `2020-06-25` test cohort:

| Model + Interval Method | MAE | RMSE | Bias | R² | Spearman | 80% Coverage | Mean Width | Fit Time |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `RandomForestRegressor` (current tree 10–90) | 83.64 | 154.44 | +25.70 | 0.3429 | 0.5312 | 88.63% | 234.74 | 54.2 s |
| `RandomForestRegressor` (split-conformal 80%) | 83.64 | 154.44 | +25.70 | 0.3429 | 0.5312 | 79.46% | 241.46 | 54.2 s |
| `GradientBoostingRegressor` (quantile pair / CQR) | **69.87** | 149.89 | -8.43 | 0.3811 | **0.5569** | 92.95% | 219.66 | +147.0 s |
| **`GradientBoostingRegressor` (split-conformal 80%)** | **69.87** | 149.89 | **-8.43** | 0.3811 | **0.5569** | **82.27%** | **197.40** | **36.2 s** |
| `TwoStepBuySpend` (split-conformal 80%) | 76.28 | **147.57** | +8.22 | **0.4001** | 0.5399 | 81.09% | 213.91 | 45.6 s |

- **Paired bootstrap (`2,000` resamples, `hm_54k`):** GBR beat RF by **`+13.76` MAE** (`95% CI [+13.19, +14.34]`, `p < 0.001`) and beat TwoStep by **`+6.40` MAE** (`95% CI [+6.14, +6.66]`, `p < 0.001`). On saved UCI `backtest_predictions.csv` (`n = 5,253`), RF beat `baseline_prev90` by `+17.69 GBP` (`95% CI [+0.34, +34.25]`) and `baseline_rate` by `+27.19 GBP` (`95% CI [+11.99, +42.38]`).
- **Recommendation:** Keep `RandomForestRegressor` (`m2-rf-v2`) as the published production default until the team formally approves a model-selection rule. When upgrading `clv_core`, **`GradientBoostingRegressor` (Huber loss) with validation split-conformal 80% intervals** is the strongest candidate (lowest MAE, lowest bias, highest Spearman, best top-20% capture, tighter and better-calibrated 80% intervals, and 33% faster training with no extra quantile-pair fits).

## Rolling evaluation

Before validation, the shared model uses up to four consecutive 90-day cohorts with at least 30 days of prior history. The first supplies training labels. Each later fold refits a fixed forest on all previous eligible cohorts (20 training rows minimum) and scores at least 15 customers. Training targets end before the first evaluation transaction. The displayed date is the exclusive training cutoff and inclusive forecast start. End dates are exclusive. Compare MAE with prior 90-day signed revenue, RMSE with MAE for large errors, and signed bias with zero. Positive bias means overprediction. The subsequent validation row is used for tuning. The final test is held out from selection. Older saved runs may show just two rows.
