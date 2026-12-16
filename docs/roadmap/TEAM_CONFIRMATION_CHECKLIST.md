# Team Confirmation Checklist (Pre-M2 Modeling & Roadmap Gate)

> **Stop here before doing more M2 modeling or starting M0–M12 implementation.**  
> Every item below must be reviewed and signed off by its owner, because `docs/data/data_policy.md`, `docs/data/output_contract.md`, `docs/data/model_card.md`, and `data-pipeline/exports/model_run.json` currently remain in **`proposed` / `draft`** status in `capstone-01-main_(2).zip`.

---

## 1. M1 / Project Lead — Scope, Success Criteria & Approved Claims

- [ ] **Required roadmap tasks:** Confirm which milestone tasks in [PROJECT_PLAN_V2.md](./PROJECT_PLAN_V2.md) and [`tasks/`](./tasks/) are required for the next release vs. deferred (`P0` minimum vs. `P1`/`P2`/`M12`).
- [ ] **Definition of success:** Confirm concrete acceptance thresholds (e.g., whether the model must beat the best baseline on MAE across most rolling backtest windows, top-decile lift/capture targets, and completeness of the limitations documentation).
- [ ] **Approved project claims & wording:**
  - Confirm the target wording everywhere is **"signed 90-day net revenue"** (not profit and not true lifetime value).
  - Approve the Claims Policy rules in [M0-stop-bleeding-and-decisions.md](./tasks/M0-stop-bleeding-and-decisions.md) (`F-04`): do not claim general *"accuracy %"*, *"lifetime value"*, *"increases profit"*, or *"AI churn prediction"* (unless a trained churn model is built and evaluated).
  - Resolve the **product name mismatch** between the repository (`Vyora` in `README.md` and `frontend/docker/40-vyora-env.sh`) and Project Plan v2 (`Valora`).

**Owner sign-off:** ______________________ **Date:** ______________

---

## 2. M1 + M3 — Cleaning Rules & Pipeline Policy (`docs/data/data_policy.md`, `data-pipeline/config.py`)

Approve or amend each proposed rule currently implemented in the M2 offline pipeline (and decide how the CSV upload cleaner in `backend/app/services/csv_upload_service.py` will match them):

- [ ] **Missing `Customer ID`:** Exclude from customer-level features and predictions; keep row counts and signed revenue in the data-quality audit (22.8% of rows / ~14% of signed revenue on UCI Online Retail II).
- [ ] **Cancellations / returns:** Keep lines in revenue (`Quantity * UnitPrice`, preserving sign); identify invoices starting with `C` and do not count them as orders; keep negative quantities when `UnitPrice > 0`.
- [ ] **Duplicates:** Keep the first exact business-line copy across the stacked workbook; report within-sheet duplicates and cross-sheet repeats separately.
- [ ] **Non-product stock codes:** Approve or amend `NON_PRODUCT_STOCK_CODES` in `data-pipeline/config.py` (`POST`, `D`, `DOT`, `M`, `BANK CHARGES`, `AMAZONFEE`, `S`, `B`, `ADJUST`, `ADJUST2`, `CRUK`, `TEST001`, `TEST002`, `PADS`, `SAMPLES`, `C2`).
- [ ] **Prices & zero quantity:** Exclude `UnitPrice <= 0` from customer modeling (report separately); confirm keeping `Quantity == 0` when other inclusion rules pass.
- [ ] **Customer eligibility:** Require at least one non-cancellation invoice strictly before the cutoff; retain eligible customers with zero target revenue; do not clip negative targets or predictions.
- [ ] **Currency:** Confirm `GBP` for the UCI dataset and policy for user-uploaded CSVs (single-currency dataset property vs. mixed-currency warning).
- [ ] **Cutoff dates:** Approve or amend `TRAIN_CUTOFFS` (`2010-09-01`, `2010-12-01`, `2011-03-01`), `VALIDATION_CUTOFF` (`2011-06-01`), `TEST_CUTOFF` (`2011-09-09`), and dashboard cutoff (`2011-12-10`).
- [ ] **Status transition:** Approve flipping `policy_status` from `proposed` to `approved` in `docs/data/data_policy.md` and `data-pipeline/exports/model_run.json` (`F-03`).

**M1 sign-off:** ______________________ **M3 sign-off:** ______________________ **Date:** ______________

---

## 3. M3 / Backend — Contracts, Signed Money, Versioning & Rolling Evaluation

- [ ] **Field mapping (`docs/data/output_contract.md`):** Confirm the JSON/DB mapping for `customers_metrics.json`, `predictions_90d.json`, and `model_evaluation.json` (`customer_id` as string, `snapshot_date`, `frequency`/`total_orders`, `recency_days`, `monetary_value` = `avg_order_value`, `historical_revenue` = signed `net_revenue`, `predicted_90d_revenue`).
- [ ] **Signed-money handling:** Confirm keeping negative `historical_revenue`, `predicted_90d_revenue`, and evaluation values rounded to cents in signed numeric DB columns without clipping.
- [ ] **Run versioning (`model_run_id`):** Confirm immutability/versioning rules (exact repeat imports idempotent; modified published artifacts rejected; new runs require a new `model_run_id`; `owner_id` + `dataset_id` scoping).
- [ ] **Rolling evaluation boundary:** Confirm whether multi-window rolling-origin evaluation stays outside the current API/importer JSON format (offline report/JSON extension only) or requires schema/API changes (`evaluation_metrics`, `/model-evaluation`).
- [ ] **PostgreSQL verification:** Confirm running Alembic migrations + `import_pipeline.py` against a provisioned disposable PostgreSQL instance (earlier verification used SQLite).

**Owner sign-off:** ______________________ **Date:** ______________

---

## 4. Frontend Owner — Displayed Values, Plain Labels & Unavailable Fields

- [ ] **Values shown in UI:** Confirm which metrics appear on Manager pages (`/app`, `/app/customers`, `/app/predictions`, `/app/insights`) vs. Analyst pages (`/app/evaluation`).
- [ ] **Plain-language labels:** Approve the plain-language mapping in [M7-frontend-and-ux-v2.md](./tasks/M7-frontend-and-ux-v2.md) (e.g., *"Expected spend in the next 90 days"*, *"Average miss, in money"*, *"Simple guess we compare against"*, and explicitly labeling rule-based churn/segments as **"rule-based"**).
- [ ] **Unavailable / omitted values:** Confirm how the UI displays fields omitted by the M2 pipeline (`name`, `email`, `company`, `confidence_low`, `confidence_high`, predicted order counts, or cold-start / unpopulated `segment`, `churn_risk`, `p_active`) — e.g., explicit `"Unavailable"` / `"Not provided"` / `"Not enough history"` states rather than inferred placeholders.
- [ ] **Landing showcase:** Confirm removing or clearly labeling placeholder rows in `frontend/src/features/landing/components/LandingProductShowcase.tsx`.

**Owner sign-off:** ______________________ **Date:** ______________

---

## 5. Whole Team — Scope of Extra Models, Gains/Lift & Second Dataset

Decide explicitly what is **required**, assign an **owner**, and define **acceptance criteria** (or mark **Out of Scope**):

| Item | Required? (Yes / No) | Owner | Acceptance Criteria |
|---|---|---|---|
| Additional candidate models (`F-36`: GBM, linear, two-step) | | | |
| Classic benchmark (`F-37`: BG/NBD + Gamma-Gamma) | | | |
| Trained `"will buy in next N days"` model vs. labeled rule-based churn (`F-39`) | | | |
| Gains / lift decile reporting & rank correlation (`F-41`) | | | |
| Prediction intervals (`low`, `high`) & empirical coverage (`F-40`) | | | |
| Second dataset (`F-46`, **optional unless team agrees**) | | | |

**Team agreement recorded by:** ______________________ **Date:** ______________

---

## 6. Security / Deployment Owner — Storage, Retention, Access Controls & Deployment

Confirm before **any private or customer-uploaded data** is processed:

- [ ] **Data storage:** Confirm where raw uploads, processed transactions, model artifacts, and PostgreSQL data live, and confirm raw customer CSVs/workbooks remain outside Git.
- [ ] **Retention & deletion:** Confirm retention periods for uploaded CSVs and derived customer records, and confirm requirements for `"Delete my dataset"` / `"Delete my account data"` (`F-17`).
- [ ] **Access controls:** Confirm authentication/authorization controls beyond existing Supabase JWT verification + `owner_id` filtering (`0004_per_user_isolation.py`): Supabase Postgres RLS (`F-14`), upload rate limiting (`F-15`), production CORS origins (`F-16`), and whether `/docs` is disabled in production.
- [ ] **PII & export safety:** Confirm handling of customer names/emails (no PII in logs or stack traces) and CSV formula-injection protection (`F-53`).
- [ ] **Deployment expectations:** Confirm hosting targets, HTTPS/security headers, secret management, backup/restore testing, and rollback expectations (`M10`).

**Owner sign-off:** ______________________ **Date:** ______________
