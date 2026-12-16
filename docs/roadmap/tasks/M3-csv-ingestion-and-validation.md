# M3 — CSV Ingestion and Validation v2

**Size:** M (1–3 days)  
**Prerequisites:** Can start alongside M1 (`clv_core` + schema v2)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## CSV validation specification
Every check returns **Pass / Warn / Fail**, a plain-language message, and a count/metric. Thresholds below are initial defaults; confirm against real data in [TEAM_CONFIRMATION_CHECKLIST.md](../TEAM_CONFIRMATION_CHECKLIST.md).

| Layer | Check | Fail when | Warn when | Message to user |
|---|---|---|---|---|
| File | Type and extension | not CSV/TSV text | — | "Please upload a .csv file." |
| File | Size | over limit (today 26M characters) | near limit | "File is too large." |
| File | Rows | zero rows or over row cap | — | "No data rows found." |
| File | Encoding | cannot be read | needed fallback | "We read this file as X. Check special characters." |
| File | Header | missing, empty or duplicate names | — | "Column names are missing or repeated." |
| Mapping | Customer ID | >95% empty | almost every row has a different ID | "Is this really the customer column?" |
| Mapping | Date | <80% readable | <98% readable, or day/month ambiguous | "We read '03/04/2011' as 3 April. Is that right?" |
| Mapping | Amount | <80% numeric | decimal comma suspected | "Amounts look like 12,50. Choose comma as decimal?" |
| Mapping | Quantity x price mode | quantity or price not numeric | many negatives | "Check Quantity and Unit Price." |
| Rows | Rows dropped | >50% dropped | >20% dropped | "30% of rows were removed: 12% no customer ID, ..." |
| Rows | Duplicates | — | >10% | "Many duplicate rows removed." |
| Rows | Future dates | — | any | "Some orders are dated in the future." |
| Rows | Outliers | — | extreme amounts | "A few very large orders may dominate results." |
| Rows | Cancellations | — | >20% | "Many returns found; kept as negative revenue." |
| Fitness | Customers | <100 | <500 | "Too few customers for a fair test." |
| Fitness | Repeat buyers | none | <10% | "Few customers bought more than once." |
| Fitness | History length | <2x horizon | <12 months | "Less than a year of history; seasonal effects may be missed." |
| Fitness | Currency | invalid code | several currencies suspected | "Mixed currencies can give wrong totals." |

Rules:
- Show the full report **before** training starts; user confirms on `Warn`; `Fail` blocks training.
- Save the validation report with the job so results always show input cleanliness.
- Never silently change data meaning; count and show every change.
- Treat names and emails as personal data (never log them).

## Tasks
- [ ] **F-19 (P0)** Validation report object (`pass`/`warn`/`fail` per check) saved with each upload.
- [ ] **F-20 (P0)** File-level checks (type, size, encoding, row cap).
- [ ] **F-21 (P0)** Mapping checks (is the chosen customer column sensible, are dates readable, are amounts numeric).
- [ ] **F-22 (P0)** Date format choice (day-first or month-first) with a preview of how 5 dates were read.
- [ ] **F-23 (P0)** Number format choice (dot or comma decimal) with a preview.
- [ ] **F-24 (P1)** Row-level report: how many rows dropped and why; warn/fail thresholds.
- [ ] **F-25 (P1)** Dataset fitness checks (enough customers, repeat buyers, history length).
- [ ] **F-26 (P1)** Show the report in the UI before training starts; user confirms.
- [ ] **F-27 (P2)** Save and reuse column mappings per workspace.
- [ ] **F-28 (P2)** Detect mixed currencies and warn.
