# Data policy for Online Retail II

**Status: Proposed by M2. M1 and M3 must approve this policy before its outputs are used as the project's official results.**

Source: Chen, D. (2012), *Online Retail II*, UCI Machine Learning Repository, DOI [10.24432/C5CG6D](https://doi.org/10.24432/C5CG6D), CC BY 4.0. Currency is GBP. Keep the original workbook unchanged and out of Git.

## Data grain and customer identity

- A source row is one product line on an invoice; an order is a distinct invoice number.
- A customer is identified only by the source `Customer ID`. Do not invent IDs.
- Rows with missing customer IDs are excluded from customer-level features and predictions. They remain in the audit, including their row count and signed revenue.
- A customer is eligible at a cutoff only if they had at least one non-cancellation invoice before that cutoff. Customers who first purchase later are outside the prediction population.

## Proposed transaction rules

| Case | Current pipeline behavior | Rationale / caveat |
|---|---|---|
| Line revenue | `Quantity * UnitPrice` | Preserve signed values. |
| Cancellation invoice | Keep lines in revenue; identify invoices starting with `C`; do not count these invoices as orders. | No reliable cancellation-to-sale pairing is assumed. |
| Negative quantity | Keep when unit price is positive. | Signed adjustments can occur on non-`C` invoices too; they are not automatically paired. |
| Unit price <= 0 | Exclude from customer modeling; report separately. | Zero/negative-price rows need team review. |
| Non-product stock codes | Exclude codes listed in `config.py`; report their impact. | Review the code list with M1/M3 before final use. |
| Exact duplicate lines | Keep the first exact business-line copy across the stacked workbook. | The two sheets overlap in dates, so report within-sheet duplicates and cross-sheet repeats separately; quantify before approval. |
| Zero quantity | Keep when the other inclusion rules pass; contributes zero line revenue. | Confirm with the team. |

Cleaning-rule counts and revenue impacts overlap: a row can be counted under multiple flags. Do not add those category totals together as though they were disjoint.

## Prediction definition

- Target: signed net revenue attributed to an eligible customer during `[cutoff, cutoff + 90 days)`.
- Features use only invoices strictly before the cutoff.
- Keep eligible customers with zero target revenue.
- Reject cutoffs without a fully observed 90-day target window.
- Report negative targets and predictions as observed; do not silently clip them.
- This is a 90-day revenue proxy, not lifetime profit or a causal marketing recommendation.

## Current proposed cutoffs

| Split | Cutoff(s) | Target window end (exclusive) |
|---|---|---|
| Train | 2010-09-01, 2010-12-01, 2011-03-01 | Through 2011-05-30 |
| Validation | 2011-06-01 | 2011-08-30 |
| Final test | 2011-09-09 | 2011-12-08 |
| Dashboard prediction | Day after the last observed transaction | No observed target |

The schedule is encoded in `config.py` and remains provisional until the team confirms it.

## Supplementary rolling-origin evaluation

The pipeline additionally evaluates three non-overlapping 90-day test windows at cutoffs 2011-03-01, 2011-06-01, and 2011-09-09. At each cutoff, only earlier labelled snapshots whose complete 90-day targets are observed by that cutoff may be used for training. These supplementary results are exported separately and are not part of the current M3 importer split contract. M1/M2/M3 should approve whether these cutoffs are suitable before presenting the results as official.
