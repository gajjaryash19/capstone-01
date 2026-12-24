# 13. MIS Reports Design

Management Information System (MIS) reports turn Vyora's stored transaction snapshots, rule-based RFM tiers, model predictions, and evaluation splits into structured decision views and downloadable exports.

> **Data note:** Sample values in R1–R4 come from the committed UCI Online Retail II historical baseline snapshot (`ml/data/exports/`, cutoff `2011-12-10`, currency `GBP`, `5,852` scored accounts) captured during live local seeding. Values in R5 illustrate schema output columns for a completed upload/audit trail.

## 13.1 Report Catalogue

| ID | Report Name | Primary User | Format & Surface | Purpose |
|---|---|---|---|---|
| **R1** | Portfolio Revenue & Forecast Summary | Owner, Editor, Viewer | `/app` Overview KPIs & JSON | Monitor signed historical net revenue vs expected 90-day revenue |
| **R2** | Cohort / RFM Segment Health Report | Owner, Editor, Viewer | `/app/segments` & JSON | Compare customer headcount share vs revenue concentration per segment |
| **R3** | Retention Action Queue Report | Owner, Editor, Viewer | `/app/insights` + CSV export | Prioritize outreach lists (`Best going quiet`, `Likely to buy soon`, `Sleeping`) |
| **R4** | Model Evaluation & Benchmark Report | Owner, Evaluator | `/app/evaluation` + `model_evaluation_report.md` | Audit MAE, RMSE, Bias, and baseline deltas across chronological splits |
| **R5** | Data Quality, Upload & Audit Trail Report | Owner, Operator | `/app/upload`, `/app/profile`, `data_quality_report.md` | Track cleaning-rule row drops, validation verdicts, and dataset mutations |

## 13.2 Common Design Standards

| Aspect | Standard |
|---|---|
| **Access control** | Scoped automatically by PostgreSQL RLS (`owner_id`, `dataset_id`) and active `datasetId` selector |
| **Monetary rule** | Signed net revenue preserving cancellations and returns; stored as `NUMERIC(12–14, 2)` without clipping |
| **Currency labeling** | Always explicitly displayed (`GBP`, `EUR`, `USD`, etc.); never silently mixes currencies |
| **CSV export safety** | Formula-injection sanitization prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` |
| **Null transparency** | Missing optional attributes (`name`, `email`, `confidence_low/high`, `predicted_orders`) remain blank / `—` |
| **Pagination & sorting** | Directory/export tables support sorting and pagination (`pageSize` 1–100 in UI; full streaming CSV export) |
| **Provenance footer** | Reports attach `cutoff_date`, `model_run_id`, `horizon_days`, `policy_version`, and generation timestamp |

## 13.3 R1: Portfolio Revenue & Forecast Summary

| Item | Specification |
|---|---|
| **Purpose** | Summarize aggregate historical net revenue, 90-day predicted revenue, account count, and repeat rate |
| **Users** | Owner, Editor, Viewer |
| **Parameters** | `datasetId` (optional) |
| **Source tables** | `customer_metrics`, `predictions`, `model_runs`, `datasets` |
| **Endpoint** | `GET /api/v1/summary` |

**Sample layout (UCI Online Retail II baseline, cutoff `2011-12-10`)**

| Metric | Measured Value | Notes |
|---|---:|---|
| Snapshot Accounts | 5,852 | Eligible customers with ≥1 non-cancellation order pre-cutoff |
| Historical Net Revenue (GBP) | 16,414,559.09 | Signed sum including returns & cancellations (`m2-rf-v2` exports) |
| Expected 90-Day Spend (GBP) | 3,080,486.53 | `RandomForestRegressor` (`m2-rf-v2`) |
| Mean Expected 90-Day Spend (GBP) | 526.40 | Mean across scored accounts |
| Repeat Purchase Rate | 72.4% | Accounts with `total_orders > 1` |

**Simplified SQL query**

```sql
SELECT COUNT(*)                           AS snapshot_accounts,
       SUM(cm.historical_revenue)         AS historical_net_revenue,
       SUM(p.predicted_90d_revenue)       AS expected_90d_spend,
       AVG(p.predicted_90d_revenue)       AS mean_expected_90d_spend,
       AVG((cm.total_orders > 1)::int)    AS repeat_purchase_rate
FROM customer_metrics cm
LEFT JOIN predictions p
  ON p.owner_id = cm.owner_id
 AND p.dataset_id = cm.dataset_id
 AND p.customer_id = cm.customer_id
 AND p.model_run_id = :model_run_id
WHERE cm.owner_id = :owner_id
  AND cm.dataset_id = :dataset_id
  AND cm.snapshot_date = :cutoff_date;
```

## 13.4 R2: Cohort / RFM Segment Health Report

| Item | Specification |
|---|---|
| **Purpose** | Reveal revenue concentration and risk distribution across deterministic RFM cohorts |
| **Users** | Owner, Editor, Viewer |
| **Source tables** | `customer_metrics`, `predictions` |
| **Endpoint** | `GET /api/v1/summary` (`tierDistribution`, `segmentHealth`) |

**Sample layout (UCI baseline highlights verified on `/app/segments`)**

| Segment (Rule-Based) | Customers | Population Share | Historical Net Revenue (GBP) | Revenue Share | Avg. Heuristic `p_active` |
|---|---:|---:|---:|---:|---:|
| Champions | 1,267 | 21.7% | 10,920,137.76 | 66.7% | 95.0% |
| Loyal | 1,065 | 18.2% | 2,350,545.77 | 14.4% | 85.0% |
| Promising | 703 | 12.0% | 382,032.72 | 2.3% | 84.1% |
| At Risk | 838 | 14.3% | 1,394,401.75 | 8.5% | 39.8% |
| Needs Attention | 141 | 2.4% | 60,087.11 | 0.4% | 49.5% |
| Dormant | 1,838 | 31.4% | 1,252,830.31 | 7.7% | 15.3% |
| **Total** | **5,852** | **100.0%** | **16,360,035.42** | **100.0%** | — |

## 13.5 R3: Retention Action Queue Report

| Item | Specification |
|---|---|
| **Purpose** | Provide prioritized customer contact lists with plain-language explanations and downloadable CSVs |
| **Users** | Owner, Editor, Viewer |
| **Queues** | `bestGoingQuiet` (high-spend regulars going silent), `likelyToBuySoon`, `sleepingCustomers` |
| **Source tables** | `customers`, `customer_metrics`, `predictions` |
| **Endpoints** | `GET /api/v1/actions`, `GET /api/v1/datasets/{dataset_id}/export/customers.csv` |

**Sample layout (`Best customers going quiet`, top rows from UCI baseline)**

| Customer ID | Segment | Risk (Rule) | Past Spend (GBP) | Next 90d Forecast (GBP) | Orders | Recency (Days) |
|---|---|---|---:|---:|---:|---:|
| 16754 | Dormant | high | 54,692.82 | 1,613.63 | 29 | 372 |
| 13093 | At Risk | moderate | 53,283.30 | 1,297.04 | 55 | 275 |
| 17850 | Dormant | high | 50,407.77 | 1,332.60 | 155 | 372 |
| 15098 | At Risk | moderate | 39,619.50 | 3,425.96 | 3 | 182 |

## 13.6 R4: Model Evaluation & Benchmark Report

| Item | Specification |
|---|---|
| **Purpose** | Audit model error against naive/reference baselines across out-of-time validation and test splits |
| **Users** | Owner, Evaluator, Analyst |
| **Source tables** | `model_runs`, `evaluation_metrics` |
| **Endpoints** | `GET /api/v1/model/evaluation`, `GET /api/v1/model/runs` |

**Sample layout (Test split, `n = 5,253`, cutoff `2011-09-09`, GBP, `m2-rf-v2` exports)**

| Model | MAE (GBP) | RMSE (GBP) | Bias (GBP) | Zero-Spend Share | Is Baseline |
|---|---:|---:|---:|---:|:---:|
| `RandomForestRegressor` | 386.99 | 1,960.91 | -168.50 | 0.5610 | No |
| `GradientBoostingRegressor` | **381.44** | 1,944.71 | -238.82 | 0.5610 | Yes* |
| `TwoStepBuySpend` | 383.28 | 1,962.64 | -203.79 | 0.5610 | Yes* |
| `baseline_prev90` | 404.94 | 2,070.37 | -181.24 | 0.5610 | Yes |
| `baseline_rate` | 414.07 | **1,885.14** | -35.35 | 0.5610 | Yes |
| `baseline_zero` | 517.95 | 3,119.51 | -516.89 | 0.5610 | Yes |

*(In `model_evaluation.json`, `is_baseline` marks rows other than the primary published model `RandomForestRegressor`.)*

**Simplified SQL query**

```sql
SELECT split_name, metric_name, metric_value, sample_count, is_baseline
FROM evaluation_metrics
WHERE owner_id = :owner_id
  AND model_run_id = :model_run_id
ORDER BY split_name, is_baseline, metric_name;
```

## 13.7 R5: Data Quality, Upload & Audit Trail Report

| Item | Specification |
|---|---|
| **Purpose** | Document cleaning-rule impacts (`ml/src/clean.py`), CSV upload validation verdicts, and dataset audit events |
| **Users** | Workspace Owner, Operator |
| **Source tables** | `upload_jobs`, `validation_reports`, `audit_logs` |
| **Endpoints** | `GET /api/v1/uploads`, `GET /api/v1/audit-logs` |

**Sample layout (UCI cleaning audit excerpt from `docs/data/data_quality_report.md`)**

| Cleaning Rule | Rows Affected | Share of Raw Rows | Revenue Impact (GBP) |
|---|---:|---:|---:|
| Total raw rows | 1,067,371 | 100.00% | 19,286,503.43 |
| Missing Customer ID *(excluded)* | 243,007 | 22.77% | 2,638,211.04 |
| Cancellation invoices (`C` prefix) *(retained, signed)* | 19,494 | 1.83% | -1,527,415.00 |
| Unit price ≤ 0 *(excluded)* | 6,207 | 0.58% | -158,676.14 |
| Non-product stock codes *(excluded)* | 5,830 | 0.55% | -98,844.79 |
| Cross-sheet exact duplicates *(excluded)* | 22,202 | 2.08% | 376,266.82 |
| **Rows kept after cleaning** | **806,150** | **—** | **16,413,152.96** |

*(Rules overlap; individual counts do not sum linearly to the excluded row total.)*

---

**Navigation:** [← Previous: 12. GUI Design](12-GUI-DESIGN.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 14. Conclusion and Future Scope →](14-CONCLUSION-AND-FUTURE-SCOPE.md)
