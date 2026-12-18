# Data policy for Online Retail II

**Status: Approved by M1 (Tech Lead) (`m1-cleaning-policy-approved-v1`). Historical UCI outputs from earlier M2 batch runs remain labeled as offline baseline snapshots.**

Source: Chen, D. (2012), *Online Retail II*, UCI Machine Learning Repository, DOI [10.24432/C5CG6D](https://doi.org/10.24432/C5CG6D), CC BY 4.0. Currency is GBP. Keep the original workbook unchanged and out of Git.

Until the two-user isolation test, dataset deletion endpoint, HTTPS, database backups, and retention controls are live, the application and pipeline may use only public UCI or synthetic data. The workbook and processed lines remain local; do not add private customer records, names, emails, or secrets to Git or run logs.

## Data grain and customer identity

- A source row is one product line on an invoice; an order is a distinct invoice number.
- A customer is identified only by the source `Customer ID`. Do not invent IDs.
- Rows with missing customer IDs are excluded from customer-level features and predictions. They remain in the audit, including their row count and signed revenue.
- A customer is eligible at a cutoff only if they had at least one non-cancellation invoice before that cutoff. Customers who first purchase later are outside the prediction population.

## Approved transaction rules

| Case | Current pipeline behavior | Rationale / caveat |
|---|---|---|
| Line revenue | `Quantity * UnitPrice` | Preserve signed values. |
| Cancellation invoice | Keep lines in revenue as non-positive signed amounts; identify invoices starting with `C`; do not count these invoices as orders. | The pipeline forces positive source amounts on `C` invoices to negative and records that adjustment in the audit. No reliable cancellation-to-sale pairing is assumed. |
| Negative quantity | Keep when unit price is positive. | Signed adjustments can occur on non-`C` invoices too; they are not automatically paired. |
| Unit price <= 0 | Exclude from customer modeling; report separately. | Zero/negative-price rows need team review. |
| Non-product stock codes | Exclude codes listed in `config.py`; report their impact. | Review the code list with M1/M3 before final use. |
| Exact duplicate lines across worksheets | Exclude a repeated row classified as a cross-sheet copy; match all business fields, not only invoice/SKU. | The workbook sheets overlap in time. Within-sheet repetition is classified separately and retained in the primary data. |
| Exact duplicate lines within one worksheet | Retain in the approved primary dataset; report separately and compare against a sensitivity run that excludes them. | These may be repeated source lines or valid repeated purchases; the sensitivity result lets M1/M3 audit the effect. Within-sheet classification takes precedence for repeated copies in the same worksheet. |
| Zero quantity | Keep when the other inclusion rules pass; contributes zero line revenue. | Confirm with the team. |

Cleaning-rule counts and revenue impacts overlap: a row can be counted under multiple flags. Do not add those category totals together as though they were disjoint.

## Prediction definition

- Target: signed net revenue attributed to an eligible customer during `[cutoff, cutoff + 90 days)`.
- Features use only invoices strictly before the cutoff.
- Keep eligible customers with zero target revenue.
- Reject cutoffs without a fully observed 90-day target window.
- Report negative targets and predictions as observed; do not silently clip them.
- This is a 90-day revenue proxy, not lifetime profit or a causal marketing recommendation.

## Approved cutoffs

| Split | Cutoff(s) | Target window end (exclusive) |
|---|---|---|
| Train | 2010-09-01, 2010-12-01, 2011-03-01 | Through 2011-05-30 |
| Validation | 2011-06-01 | 2011-08-30 |
| Final test | 2011-09-09 | 2011-12-08 |
| Dashboard prediction | Day after the last observed transaction | No observed target |

The schedule is codified in `clv_core/config.py` and `data-pipeline/config.py` (`m1-cleaning-policy-approved-v1`).

## Confirmed evaluation cutoffs

The team selected `2011-09-09` as the fixed final cutoff. Supplementary rolling cutoffs are `2011-03-01`, `2011-06-01`, and `2011-09-09`; their 90-day target windows do not overlap. Training at each rolling cutoff may use only earlier labelled cutoffs whose complete target window ended by that date. GBP is the only currency in this UCI source. These dates and rules are approved under `m1-cleaning-policy-approved-v1`.

## Sensitivity checks

The primary policy retains negative-quantity rows when unit price is positive and retains within-worksheet exact duplicates. The pipeline reports two one-factor-at-a-time alternatives on the fixed final cutoff: excluding negative-quantity rows, and excluding within-worksheet exact duplicates. Each report includes removed row/revenue counts, sample size, MAE/RMSE/bias, and metric deltas from the primary policy. These are policy sensitivity results, not model-selection proof.
