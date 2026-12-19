# Vyora Roadmap (What Is Left To Build)

This file lists only the **unfinished tasks** left in the project, written in plain, everyday English so everyone on the team can follow along easily.

> **Quick note on what is already working:**
> User login and per-user data separation, PostgreSQL workspaces and multiple uploaded datasets, shared CSV cleaning and ML code (`clv_core`), CSV format checking before training (dates, commas, column mapping), the Dataset Switcher in the header, plain-language customer screens, Action Center outreach queues ("Best customers going quiet", "Likely to buy soon", "Sleeping customers"), Dataset settings/delete, approved data policies, and automated unit/contract tests are **already built**.

---

## 1. Security & Account Protection (Before Real Store Data)

- [x] **Turn on extra database locks in Supabase** (`F-14`): Add Row-Level Security (RLS) inside Supabase Postgres so each user's rows stay locked even at the database level.
- [x] **Limit fast repeat uploads** (`F-15`): Stop any user from accidentally or unfairly starting too many CSV uploads in a few seconds.
- [x] **Lock down live website addresses** (`F-16`): Allow only our real website URL in production CORS settings, and decide whether the public `/docs` API page should be turned off when live.
- [x] **Add a full "Delete my account data" button** (`F-17`): Deleting single uploaded datasets already works; next is a button that deletes a user's entire workspace and account history in one go.
- [x] **Keep an activity log** (`F-18`): Record a simple audit trail whenever someone uploads, changes, or deletes a dataset.

---

## 2. Smoother CSV Uploads & Data Checks

- [x] **Remember column choices** (`F-27`): Save a store owner's CSV column mapping automatically so they do not have to pick columns again next month.
- [x] **Warn about mixed currencies** (`F-28`): If one uploaded CSV mixes GBP and USD in a currency column, warn the user instead of quietly mixing numbers.
- [ ] **Re-run the big Excel workbook locally** (`M2 / M1`): Regenerate the offline benchmark files in `data-pipeline/exports/` whenever a team member places the full UCI `online_retail_II.xlsx` file on their computer. *(Runner `data-pipeline/rerun_local.py` / `npm run pipeline:rerun` is ready; awaiting local `online_retail_II.xlsx` placement to regenerate committed exports.)*

---

## 3. Background Worker & Saved Models

- [x] **Run heavy model training in a separate worker** (`F-29`, `F-82`, `F-84`): Right now CSV training runs inside the backend web server; move it to its own background worker container so big files never slow down the website.
- [x] **More detailed upload stage steps** (`F-30`): Break progress updates into clearer live stages (`validating`, `cleaning`, `features`, `training`, `evaluating`, `saving`).
- [x] **Save trained model files & keep run history** (`F-31`, `F-32`): Store each trained model file safely with its seed and data fingerprint so owners can compare or view past runs.
- [x] **Cancel or retry a stuck upload** (`F-33`): Add buttons to stop or re-run a job if something hangs.

---

## 4. Machine Learning & Accuracy Upgrades

- [x] **Test simpler & classic benchmark models** (`F-36`, `F-37`): Add a simple linear baseline model and a classic repeat-buying math benchmark (BG/NBD + Gamma-Gamma) to compare against Random Forest.
- [x] **Safe time-based tuning** (`F-38`): Test small setting tweaks on past dates only (never peeking at future orders) and record every trial.
- [x] **Real vs. rule-based "likely to stop buying" check** (`F-39`): Test a trained "will buy in the next 90 days" classifier against our current rule-based risk tiers and show if it actually performs better.
- [x] **Real low-to-high forecast spend ranges** (`F-40`): Predict an honest price range (`low` to `high`) for each customer and check how often real spending lands inside that range.
- [x] **Interactive Gains / Lift charts in the UI** (`F-41`): Show charts on the Evaluation page proving sentences like *"Contacting the top 20% customers reaches X% of future sales"*, plus rank correlation scores and rolling backtest window tables (`F-61`).
- [x] **Check if model wins are real or luck** (`F-42`): Add a bootstrap statistical check showing confidence bars on whether the model truly beat simple guesses.
- [x] **Automatic AI forecast drivers & "Not enough history" gate** (`F-43`, `F-44`): Show permutation-based reasons per customer and flag brand-new buyers with too few orders cleanly.
- [x] **Check for changing store habits (Drift check)** (`F-47`): When a shop uploads a new CSV, warn if order sizes or patterns changed sharply since the previous upload.
- [x] **Test on a second shop dataset** (`F-46`): Verify `clv_core` works cleanly on a completely different non-UK business structure. *(Validated on a **synthetic** EUR B2B stress-test dataset in `data-pipeline/validate_second_dataset.py` — see `docs/data/second_dataset_validation.md`; validating on a second real external shop CSV remains optional/manual.)*

---

## 5. Backend API Polish

- [x] **Attach a tracking ID to every error & log** (`F-50`): Include a `request_id` in every API response header and server log so bugs are easy to trace.
- [x] **Keep `openapi.json` checked automatically** (`F-52`): Make CI fail automatically if someone changes a backend route without updating `docs/api/openapi.json`.
- [x] **Backend CSV export download** (`F-53`): Add a server endpoint (`GET /datasets/{id}/export/customers.csv`) for downloading large customer lists directly, with spreadsheet formula protection (`=`, `+`, `-`, `@`).
- [x] **Short memory cache for summary charts** (`F-54`): Cache dashboard summary numbers briefly so repeated page clicks feel instant.

---

## 6. Testing With Real Shop Owners & Extra Quality Checks

- [ ] **User testing with 3–5 real small-shop owners** (`F-70`): Watch real people upload a CSV and read the dashboard, write down where they get stuck, and fix the top 5 issues. *(Manual human usability sessions required.)*
- [x] **End-to-end delete & multi-dataset browser tests** (`F-72`): Extend Playwright browser tests to cover switching datasets, changing currency, and deleting an uploaded dataset end to end.
- [x] **CI coverage, security & speed gates** (`F-75`, `F-76`, `F-77`, `F-78`, `F-79`, `F-80`, `F-85`): Enforce test coverage minimums (`75%` backend / `65%` frontend), automated OpenAPI contract fuzzing (`tests/test_openapi_contract_fuzz.py`), `axe` accessibility tests in CI (note: `color-contrast` rule currently excluded), Docker image Trivy vulnerability scan & size budgets (`1.5 GiB` backend / `200 MiB` frontend), deploy & load speed smoke tests (`scripts/deploy_smoke.py`, `scripts/load_smoke.py`), and secret scanning (`scripts/check_secrets.py`).

---

## 7. Hosting & Going Live

- [x] **Choose hosting & write it down** (`F-89`): Pick where the website, API server, background worker, and PostgreSQL database will live online.
- [ ] **Live passwords, HTTPS & error alerts** (`F-88`, `F-90`, `F-91`, `F-92`, `F-93`): Set up separate `staging` and `production` environments, store all secrets only in hosting settings, enforce HTTPS, add Sentry error monitoring, and run a smoke test after every deploy (`F-87`). *(Env templates `.env.staging.example`, `.env.production.example`, Sentry hook `observability.py`, and `scripts/deploy_smoke.py` are implemented; provisioning live cloud accounts & secrets is manual.)*
- [ ] **Daily backups & practice restore** (`F-94`): Turn on automatic daily database backups and test restoring one backup to be sure it works. *(Backup/restore procedures documented in `docs/DEPLOYMENT_AND_HOSTING.md`; scheduling on live Supabase project is manual.)*

---

## 8. Team Organization, Final Guides & Presentation

- [ ] **Track work in GitHub Issues & protect `main`** (`F-06`): Move these tasks into GitHub Issues and require reviews/passing checks before merging to `main`. *(GitHub repository settings are managed on GitHub.com.)*
- [x] **Finish short project notes & guides** (`F-98`, `F-101`, `F-102`, `F-103`): Complete simple user CSV upload instructions, system recovery runbooks, and short decision notes (ADRs) explaining key choices.
- [x] **Presentation slides, live demo & Q&A prep** (`F-104`, `F-105`, `F-106`, `F-107`): Make sure every slide matches real code (never mention old table names like `pipeline_runs`), prepare a 5-minute demo script with a backup video, prepare Viva Q&A answers, and tag release `v1.0.0` with a changelog and license citation. *(Slide outline, demo script, Viva Q&A in `docs/DEMO_AND_VIVA_GUIDE.md`, `CHANGELOG.md`, and `CITATION.cff` committed; formatted `.pptx` deck, backup video recording, and `git tag v1.0.0` require team action.)*

---

## 9. Nice-To-Have Ideas (Only If Time Remains)

- [x] **"What-if" win-back simulator** (`F-108`): Show estimated recovered sales if we bring back X% of sleeping customers.
- [x] **Automatic scheduled retraining** (`F-109`): Refresh forecasts on a schedule (`weekly`/`monthly`) whenever fresh orders arrive. *(Worker scheduler `enqueue_due_retrain_jobs` in `backend/app/worker.py` enqueues due jobs onto the same dataset, advances `next_retrain_at`, and preserves model run history.)*
- [x] **One-click email tool exports** (`F-110`): Export outreach lists formatted for email marketing tools.
- [x] **Top product insights** (`F-111`): Highlight best-selling and high-return products when a product column is mapped.
- [x] **Team sharing per workspace** (`F-112`): Let multiple people from the same shop log into the same store workspace. *(Enforces verified-email `viewer`/`editor` access across analytics/dataset APIs and PostgreSQL RLS via migration `0009_workspace_sharing_rls`, while keeping deletes, uploads, audit logs, and member management owner-only. For Supabase email/password logins, enable the Custom Access Token Hook in `docs/SUPABASE_AUTH_SETUP.md` so JWTs emit top-level `email_verified: true`.)*