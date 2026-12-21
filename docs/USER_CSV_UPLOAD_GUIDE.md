# Store Owner Guide: Uploading Your Order CSV (`F-98`)

Vyora turns your store's past order CSV into a 90-day customer spend forecast and plain-language action lists.

## 1. Prepare Your CSV File
Include at least these 3 columns (any header names are fine — you can map them in Step 2):
- **Customer ID**: A unique buyer ID or email-derived customer reference (rows without a Customer ID are skipped).
- **Order Date**: Purchase date (ISO `YYYY-MM-DD`, `DD/MM/YYYY`, or `MM/DD/YYYY`).
- **Order Amount**: Either one signed line/order total column (`amount`, `total`), OR separate `Quantity` and `Unit Price` columns.

Optional helpful columns:
- **Order / Invoice ID**: Groups multi-line orders accurately (cancellations starting with `C` or negative amounts reduce customer net spend).
- **Country / Customer Name / Segment / Currency / Product**: Unlocks location filters, personalized outreach exports, mixed-currency warnings, and top-product insights.

## 2. Check Formatting & Warnings Before Training
1. Drag and drop your `.csv` or `.tsv` file (up to 20 MB / 250,000 rows) on **Upload CSV**.
2. Review the auto-detected mapping. On future monthly uploads with the same headers, Vyora **remembers your previous column mapping, currency, date format, and decimal separator** automatically.
3. Verify the **5-row Date Check and Amount Check** previews:
   - Switch **Date Format** (`Day first` vs `Month first`) if slash dates look swapped.
   - Switch **Number Decimal Format** to `Comma (123,45)` for European exports.
   - If **Currency consistency** warns about mixed currencies (e.g. `GBP` and `USD` in the same file), split or convert currencies before training so totals are not mixed.

## 3. Track Training & Manage Datasets
- Live progress runs through 6 stages: `Validating` -> `Cleaning` -> `Features` -> `Training` -> `Evaluating` -> `Saving`.
- You can **Cancel** an active upload or **Retry** a failed/cancelled upload directly from the Upload page.
- Use the **Dataset Switcher** in the top header to switch between your store uploads and the read-only demo dataset, or visit **Profile & Settings** to rename datasets, set auto-retrain cadence, view your **Activity Log**, invite teammates, or delete your workspace data.

## Campaign exports

Use the optional Customer Email field only with authorized data. Review the suggested mapping and clear it when contact processing is unnecessary. In Insights choose a queue and check the unique address count. The owner can download Email Address and Campaign Tag for the displayed queue (up to 20 rows). The import skips blank addresses, obvious malformed or formula-prefixed values and case-insensitive duplicates. The check cannot confirm deliverability or permission. Apply consent and suppression lists before sending. Keep downloads private and remove them after import.
