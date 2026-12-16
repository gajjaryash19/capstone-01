# M11 — Documentation, Final Report and Demo

**Size:** M (1–3 days; write docs as you go, finalize last)  
**Prerequisites:** M0–M10  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Tasks
- [ ] **F-98 (P0)** Fill `docs/requirements/` (user stories, acceptance criteria) and `docs/architecture/` (diagram, data flow, data model).
- [ ] **F-99 (P0)** `README.md` rewrite: what it is, screenshots, quick start (Docker), status table, limitations.
- [ ] **F-100 (P0)** Model Card and approved Data Policy in `docs/`.
- [ ] **F-101 (P1)** ADRs (short decision records): why Random Forest first, why this restructure, why this host, why rule-based vs trained churn.
- [ ] **F-102 (P1)** User guide with CSV format, column examples, and a sample file.
- [ ] **F-103 (P1)** Runbook: how to deploy, rollback, rotate secrets, fix a stuck job.
- [ ] **F-104 (P1)** Update slides: results, limitations, competitors, next steps. Fix slide/code mismatches (e.g., `pipeline_runs`).
- [ ] **F-105 (P1)** 5-minute demo script and a backup screen recording.
- [ ] **F-106 (P1)** Viva Q&A sheet (keep synced with verified implementation & numbers).
- [ ] **F-107 (P2)** Release `v1.0.0` with tag, `CHANGELOG.md`, and license file. Verify and cite the dataset license (likely CC BY 4.0).

## Viva Q&A & numbers reference
- **What does it do?** Turns past orders into a 90-day spending forecast per customer, with action lists and honest accuracy.
- **Is it lifetime value?** No — it is a 90-day signed net-revenue forecast, not profit.
- **Who uses it?** Small and medium online shops with customer IDs on orders (wholesale buyers included).
- **Why Random Forest first?** Handles uneven data with little setup and easy explainability; compared against baselines and other models (only claim models actually tested).
- **Is churn ML?** Only if `F-39` is done; otherwise label as `"rule-based score"`.
- **How do you avoid leakage?** Features use data strictly before the cutoff; time-ordered splits; verified by automated tests.
- **Reference numbers (UCI dataset):** Test MAE model `£382.65` vs `"last 90 days"` baseline `£402.97`; zero-spend share in target window `56%–66%`; rows without customer ID `22.8%` (~14% of signed revenue).
