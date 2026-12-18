# Valora (capstone-01) — Complete Project Plan v2

> **Note for agents and contributors:** Before starting M2 modeling or roadmap execution, complete [TEAM_CONFIRMATION_CHECKLIST.md](./TEAM_CONFIRMATION_CHECKLIST.md). Per-milestone actionable task checklists live under [`tasks/`](./tasks/).

---

## 0. Codebase Audit Status (`capstone-01` Current Verified State)

The master plan below (Section 1 onward) was originally drafted from an earlier repository snapshot (`gajjaryash19-capstone-01`, 235 files). Inspecting and auditing the current repository shows which items are **verified complete** (`[x]`) and which remain open or partial (`[ ]`). Always keep these status checkboxes synced with the live codebase:

| Area | Plan v2 original assumption | Verified live codebase state |
|---|---|---|
| **Product naming** | Uses `"Valora"` | Uses **`"Vyora"`** across UI, `README.md`, `frontend/docker/40-vyora-env.sh`, and tests (`VyoraDotMark.test.tsx`). Team naming sign-off open in Checklist Item 1. |
| **API auth & user isolation (`F-01`, `F-02`, `F-12`, `F-51`)** | Assumed routes lacked auth and uploads wiped tables | **Implemented (`[x]`):** `backend/app/core/auth.py` verifies Supabase JWTs (JWKS/HS256); protected routes depend on `get_current_user`; `csv_upload_service.py` scopes datasets by `owner_id` + `dataset_id = job.job_id` without destructive deletes (`0004_per_user_isolation.py`, `tests/test_auth_and_isolation.py`); pagination/sort bounds (`F-51`) enforced. Still open: multi-workspace `workspaces`/`datasets` schema (`F-08`), RLS (`F-14`), rate limits (`F-15`), `/docs` policy (`F-16`), delete endpoints (`F-17`), audit log (`F-18`). |
| **Offline ML benchmarks (`F-34`, `F-35`, `F-48`)** | Assumed single split and Random Forest only | **Implemented (`[x]` offline):** `data-pipeline/modeling.py` includes `baseline_prev90`, `baseline_rate`, and `baseline_zero` (`F-34`), 3+ non-overlapping rolling-origin windows with mean/std reporting (`F-35`), `GradientBoostingRegressor` & `TwoStepBuySpend` candidates (partial `F-36`), `decile_gains` lift (partial `F-41`), and `docs/data/model_card.md` (`F-48` draft). Online `clv_trainer.py` unification (`F-07`) and raw workbook rerun remain open. |
| **Frontend UX, bundle, tests & E2E (`F-57`–`F-72`)** | Assumed zero tests, placeholder showcase, heavy entry chunk | **Implemented (`[x]`):** `F-57` sample CSV flow, `F-62` loading/error/empty states on all views, `F-64` 3-step onboarding + glossary tooltips, `F-66` interactive `SampleCohortWorkbench`, `F-67` responsive mobile pass, `F-68` a11y + reduced-motion pass, `F-69` entry chunk reduced from `~687 KB` to `~110.5 kB` raw / `~36.1 kB` gzip (`check_bundle_size.mjs`), `F-71` Vitest + MSW (`26` files / `97` tests), and Playwright `frontend/e2e/app-flows.spec.ts` (partial `F-72` awaiting `F-17` dataset deletion). |
| **Containers & compose (`F-81`, `F-83`, `F-86`)** | Assumed no Dockerfiles or compose | **Implemented (`[x]`):** `backend/Dockerfile` (`python:3.14-slim`, `appuser`, `/health`), `frontend/Dockerfile` (`nginx-unprivileged` + `40-vyora-env.sh`), `docker-compose.yml` (`db`, `migrate` running `alembic upgrade head`, `api`, `web`, optional `seed`), `.dockerignore`, and `.github/workflows/ci.yml`. Dedicated worker (`F-29`, `F-82`), image vuln scan (`F-85`), and hosting deploy (`M10`) remain open. |
| **Still clearly open** | — | Team approvals (`data_policy.md` & `output_contract.md` still `proposed`, `model_card.md` `Draft`); unified `clv_core` (`F-07`); Schema v2 (`F-08`); pre-training validation report (`M3`); worker process (`F-29`); dataset-scoped v1 API & delete routes (`M6`); `docs/requirements` & `docs/architecture` (`F-98`). |

---

This file replaces the first roadmap. The presentation is done. Now the goal is a **complete, safe, tested, deployed product**.
It is written so you can give **one feature at a time** to your AI agent (Antigravity, Copilot, etc.).

Confidence tags: **[Certain]** = seen in the repo files. **[Likely]** = strong guess, please verify. **[Guessing]** = my opinion or a suggested number.
Source: repo dump `gajjaryash19-capstone-01` (235 files). I read code and docs. I did **not** run the app.

---

## 1. Working agreement for the AI agent

1. Do **one feature at a time** (one ID like `F-12`). Finish it fully before the next.
2. A feature is finished only when it has: working code, tests, migration (if DB changed), docs updated, lint and tests passing.
3. Do not change unrelated files. Keep pull requests small.
4. After each feature, tick its box in this file and write one line in `CHANGELOG.md`.
5. Never put real secrets in the repo. Variable names only (`.env.example`).
6. If a requirement is unclear, ask the team. Do not invent numbers or claims.
7. Never present rule-based scores as "AI predictions" (see Claims Policy, section 2).

---

## 2. Product definition

**What Valora is:** a tool that reads a customer orders CSV, checks it, cleans it, and gives each customer a fair 90-day spending forecast, with simple action lists and honest accuracy numbers.

**Target user (one sentence):** small and medium online shops that sell repeatedly to the same customers (including wholesale buyers) and only have an orders file.

**Users and what they need**
| User | Needs |
|---|---|
| Business Manager | Simple summary, best customers, "who to contact this week" |
| CRM Analyst | Customer list, filters, profile, exports, model accuracy |
| System Maintainer | Upload, validate, retrain, see job status and errors |

**Non-goals (say these out loud):** not real lifetime value, not profit, not for shops without customer IDs (for example malls), not a replacement for Klaviyo-level tools.

**Claims Policy (what the app and docs may say)**
- Say: "90-day signed net-revenue forecast", "compared with simple baselines", "tested on past data the model never saw".
- Do not say: "accurate", "lifetime value", "AI churn prediction" (unless a trained churn model exists), "increases profit".
- Always show the baseline next to the model.
- Every result page must link to "Known limitations".

**Naming:** "Valora" = product name. "CLV Prediction Platform" = project title. Use both the same way everywhere (slides, README, app).

---

## 3. Current state (from the repo dump)

| Area | Status | Evidence |
|---|---|---|
| Data pipeline (clean, features, model, exports) | Done, needs unifying | `data-pipeline/` [Certain] |
| Backend API (health, system, summary, customers, model-evaluation, uploads) | Working, **not secured** | `backend/app/api/routes/` [Certain] |
| Database + 3 migrations | Done, single-tenant | `backend/migrations/versions/` [Certain] |
| Frontend (landing, auth, 9 app pages, upload) | Mostly done | `frontend/src/app/routes/` [Certain] |
| Backend tests | 5 files in `tests/` + 2 in `data-pipeline/tests/` | [Certain] |
| Frontend tests | **None** (no test script, no test files) | [Certain] |
| CI (backend tests, lint, format, build, bundle size, Lighthouse) | Exists | `.github/workflows/ci.yml` [Certain] |
| Docker / containers | **None** | [Certain] |
| Deployment | **None** | [Certain] |
| `docs/requirements`, `docs/architecture` | **Empty** | [Certain] |
| Data policy | Still "proposed" | `docs/data/data_policy.md` [Certain] |

**Known problems to fix (priority order)**
1. [Likely] API routes have **no login/token check**. Login only guards website pages.
2. [Certain] The upload job runs **delete on 5 tables** (evaluation metrics, predictions, customer metrics, model runs, customers). One upload replaces everyone's data. Verify near lines 386–390 of `csv_upload_service.py`.
3. [Certain] Upload size is limited to 26,000,000 characters, but there is **no row limit**.
4. [Certain] Two separate cleaning code paths exist (`data-pipeline/clean.py` and `csv_upload_service.py`).
5. [Certain] Date parsing has no format option, so day/month can be read wrong without a warning.
6. [Certain] Amount parsing removes all commas, so "12,50" (decimal comma) becomes 1250.
7. [Certain] Model beats the best simple baseline only slightly (test MAE £382.65 vs £402.97) and loses on test RMSE to one baseline.
8. [Certain] Churn risk, probability active and segments are **rule-based** (`segmentation.py`), not trained.
9. [Certain] Slides mentioned a `pipeline_runs` table and class names that are not in the code.
10. [Likely] CI uses Python 3.14 and Node 24, README says Python 3.11+. Align and confirm support.
11. [Certain] Landing page placeholder rows exist in `LandingProductShowcase.tsx`.

---

## 4. Restructure plan

Two options. **Recommended: Option B now, Option A later if time remains.**

**Option B — "Lite" (safe, recommended)**
Keep `backend/` and `frontend/`. Create one shared Python package `clv_core` used by both the API and the offline pipeline.
```
capstone-01/
├─ backend/            (API, uses clv_core)
├─ frontend/
├─ clv_core/           (NEW: validation, cleaning, features, models, evaluation, segments)
├─ data-pipeline/      (thin command-line wrapper around clv_core)
├─ infra/              (NEW: Dockerfiles, compose, deploy notes)
├─ data/               (NEW: sample CSVs, synthetic data generator)
├─ docs/
└─ tests/
```
**Option A — "Full"**
```
valora/
├─ apps/api   apps/worker   apps/web
├─ packages/clv_core
├─ infra/   data/   docs/   tests/e2e
```
Only choose A if the team can retest everything after moving files.

**Target flow**
```
CSV -> validate (report) -> clean -> features -> train/evaluate -> save model + metrics
   -> database (per workspace/dataset) -> API (checked login) -> website (plain language)
```

**Target data model (proposal; add `dataset_id` to every data table)**
| Table | Key columns |
|---|---|
| workspaces | id, owner_auth_user_id, name |
| datasets | id, workspace_id, name, source_filename, currency, horizon_days, date_min, date_max, status |
| upload_jobs | id, dataset_id, stage, status, error, validation_report_id |
| validation_reports | id, job_id, checks (json), verdict (pass/warn/fail) |
| model_runs | id, dataset_id, algorithm, params, seed, data_hash, code_version, artifact_uri, metrics (json), created_at |
| customers | id, dataset_id, external_id, name, email, country |
| customer_metrics | customer_id, dataset_id, recency, frequency, monetary, ... |
| predictions | model_run_id, customer_id, predicted_net_revenue, low, high, p_active |
| evaluation_metrics | model_run_id, split, metric, value, is_baseline, segment |
| audit_log | id, workspace_id, action, at |

Existing tables [Certain]: customers, customer_metrics, evaluation_metrics, model_runs, predictions, upload_jobs.

---

## 5. Milestones (do in this order)

Size: S = under a day, M = 1–3 days, L = 3+ days. Priority: P0 must, P1 should, P2 nice.

### M0 — Stop the bleeding and decide (S)
- [x] F-01 (P0) Block all data-changing API calls without a valid login. Acceptance: upload without token returns 401. (`backend/app/core/auth.py`, `uploads.py`, `tests/test_auth_and_isolation.py`)
- [x] F-02 (P0) Stop uploads from deleting other data (temporary fix until workspaces exist). Acceptance: test shows old data survives or is clearly scoped. (`csv_upload_service.py`, `0004_per_user_isolation.py`)
- [ ] F-03 (P0) Team approves data policy; change status from `proposed` to `approved`; update `model_run.json` status.
- [ ] F-04 (P0) Write the Claims Policy into README and docs; fix wording in the app. *(Claims Policy and rule-based badges are present in `README.md` & workspace UI; Valora vs. Vyora naming decision still open in Team Confirmation Checklist.)*
- [ ] F-05 (P1) Align Python/Node versions in README and CI; pin them. *(CI & Dockerfiles pin Python `3.14` and Node `24`; `README.md` & `docs/setup.md` documented; local `.python-version`/`.nvmrc` pins optional.)*
- [ ] F-06 (P1) Create GitHub issues from this file; add milestone labels; set branch protection on `main`.

### M1 — Restructure foundation (L)
- [ ] F-07 (P0) Create `clv_core` package. Move cleaning, feature and model code there. One cleaning path only. Acceptance: pipeline CLI and API produce the same output on the same file (test).
- [ ] F-08 (P0) Schema v2: workspaces, datasets, validation_reports, `dataset_id` on data tables. New Alembic migration with upgrade and downgrade tested.
- [ ] F-09 (P1) Fix mismatch between docs/slides and DB (`pipeline_runs`): either add the table or remove mentions.
- [ ] F-10 (P1) Add indexes (dataset_id, customer external id, segment, model_run_id).
- [ ] F-11 (P1) Data import tool for the sample dataset into a demo workspace.

### M2 — Auth and data isolation (M)
- [x] F-12 (P0) API verifies the login token on every route except health. Acceptance: tests for no token, bad token, expired token. (`backend/app/core/auth.py`, `tests/test_auth_and_isolation.py`)
- [ ] F-13 (P0) Every query filters by the user's workspace. Acceptance: user A cannot read or delete user B's data (test). *(Per-user `owner_id` isolation implemented & tested; `workspaces`/`datasets` table filtering awaits `F-08`.)*
- [ ] F-14 (P1) If using Supabase Postgres, add row-level security as a second safety layer. [Likely applies]
- [ ] F-15 (P1) Rate limiting on upload and analyze endpoints.
- [ ] F-16 (P1) Production CORS list; decide if `/docs` is public.
- [ ] F-17 (P1) "Delete my dataset" and "delete my account data" endpoints.
- [ ] F-18 (P2) Audit log for upload, delete, retrain.

### M3 — CSV ingestion and validation v2 (M)
Use the table in section 6.
- [ ] F-19 (P0) Validation report object (pass/warn/fail per check) saved with each upload.
- [ ] F-20 (P0) File-level checks (type, size, encoding, row cap).
- [ ] F-21 (P0) Mapping checks (is the chosen customer column sensible, are dates readable, are amounts numeric).
- [ ] F-22 (P0) Date format choice (day-first or month-first) with a preview of how 5 dates were read.
- [ ] F-23 (P0) Number format choice (dot or comma decimal) with a preview.
- [ ] F-24 (P1) Row-level report: how many rows dropped and why; warn/fail thresholds.
- [ ] F-25 (P1) Dataset fitness checks (enough customers, repeat buyers, history length).
- [ ] F-26 (P1) Show the report in the UI before training starts; user confirms.
- [ ] F-27 (P2) Save and reuse column mappings per workspace.
- [ ] F-28 (P2) Detect mixed currencies and warn.

### M4 — Jobs and model registry (M)
- [ ] F-29 (P0) Move training out of the web process into a separate worker (a database-backed job table is enough). Acceptance: restart of API does not lose jobs; stuck jobs become "failed" with a message.
- [ ] F-30 (P0) Job stages and progress shown in UI (validating, cleaning, features, training, evaluating, saving).
- [ ] F-31 (P1) Save each trained model file with version, seed, data hash, code version. [Likely none stored today]
- [ ] F-32 (P1) Keep history of model runs per dataset and allow viewing an older run.
- [ ] F-33 (P2) Retry and cancel job.

### M5 — Machine learning v2 (L)
**Honest target:** show whether each model beats the best simple baseline, across several time windows. If not, say so.
- [x] F-34 (P0) Keep baselines: "last 90 days" and "average daily rate x horizon". Add "predict zero" baseline. *(Implemented & tested in `data-pipeline/modeling.py`; online `clv_trainer.py` unification awaits `F-07`.)*
- [x] F-35 (P0) Rolling-origin backtest with at least 3 time windows (not one season). Report mean and spread. *(Implemented in `data-pipeline/modeling.py:rolling_origin_backtest` & tested in `data-pipeline/tests/test_pipeline.py`; rerun on raw workbook pending.)*
- [ ] F-36 (P0) Add 2–3 candidate models: gradient boosting, a simple linear model, and a two-step model (will they buy? then how much?). 56–66% of customers spend zero, so this matters. *(Offline `modeling.py` includes `GradientBoostingRegressor` & `TwoStepBuySpend`; simple linear candidate pending.)*
- [ ] F-37 (P1) Add a classic benchmark (BG/NBD + Gamma-Gamma style) for comparison only. [Likely helpful for faculty questions]
- [ ] F-38 (P1) Light tuning with time-based validation only. Record all trials.
- [ ] F-39 (P1) Replace rule-based churn with a trained "will buy in next N days" model. Report AUC, PR-AUC, Brier score and a calibration check. Or keep rules and label them "rule-based score". *(Rule-based churn/p_active explicitly labeled `"Rule-based"` in UI & docs; binary classifier comparison/agreement open.)*
- [ ] F-40 (P1) Prediction range (low, high) per customer. Report how often the real value falls inside.
- [ ] F-41 (P1) Business-friendly evaluation: "If you contact the top 20% predicted customers, you reach X% of future revenue" (gains/lift by decile) and rank correlation. *(`decile_gains` and `lift_vs_random` implemented & tested in `data-pipeline/modeling.py`; rank correlation & UI lift chart remain open.)*
- [ ] F-42 (P1) Statistical check on "model beats baseline" (bootstrap range on the MAE difference).
- [ ] F-43 (P1) Explanations per customer (top reasons) using permutation importance or similar. Note that feature importance can split credit between linked features.
- [ ] F-44 (P1) Cold-start rule: customers with too little history show "not enough history".
- [ ] F-45 (P1) Small-data mode with clear warning and lower confidence label.
- [ ] F-46 (P2) Second real or synthetic dataset to show it works beyond one shop.
- [ ] F-47 (P2) Drift check when a new upload arrives (compare with last run).
- [x] F-48 (P1) Write a **Model Card** (data, target, metrics, limits, intended use, not-for-use). *(`docs/data/model_card.md` drafted; update measurements after raw workbook rerun.)*

**Success criteria [Guessing, agree as a team]:** model beats best baseline on MAE in most backtest windows; top-decile capture clearly above random; limitations page complete.

### M6 — API v2 (M)
| Endpoint (under `/api/v1`) | Purpose | Login |
|---|---|---|
| `GET /health` | Service and DB status | No |
| `GET /datasets`, `POST /datasets`, `DELETE /datasets/{id}` | Manage datasets | Yes |
| `POST /uploads/preview` | Preview columns + validation | Yes |
| `POST /uploads/analyze` | Start job | Yes |
| `GET /uploads`, `GET /uploads/{id}` | Job list and status | Yes |
| `GET /datasets/{id}/summary` | KPIs | Yes |
| `GET /datasets/{id}/customers`, `/customers/{cid}` | List, profile | Yes |
| `GET /datasets/{id}/predictions` | Forecasts | Yes |
| `GET /datasets/{id}/model-runs`, `/model-evaluation` | Accuracy, history | Yes |
| `GET /datasets/{id}/actions` | Action lists (who to contact) | Yes |
| `GET /datasets/{id}/export/customers.csv` | Export | Yes |
- [ ] F-49 (P0) Implement the dataset-scoped routes above; keep old routes working until the frontend moves.
- [ ] F-50 (P1) One error format everywhere; request ID in every log and response.
- [x] F-51 (P1) Pagination, sort and filter limits. (`backend/app/api/routes/customers.py`, `uploads.py`)
- [ ] F-52 (P1) Keep `docs/api/openapi.json` in sync; add a CI check.
- [ ] F-53 (P1) Export with protection against spreadsheet formula injection (cells starting with =, +, -, @). *(Frontend `frontend/src/lib/csv.ts` sanitizes all exported cells and is unit-tested; backend `GET /datasets/{id}/export/customers.csv` awaits `M6`.)*
- [ ] F-54 (P2) Short-lived caching for summary endpoints.

### M7 — Frontend and UX v2 (L)
- [ ] F-55 (P0) Workspace/dataset selector in the app header.
- [ ] F-56 (P0) New upload flow: choose file → map columns → see validation report → confirm → progress → results. *(Column mapping, progress stages, and results implemented; pre-training `M3` validation confirmation step pending.)*
- [x] F-57 (P0) "Use sample data" button. (`CsvUploadView.tsx`, `CsvDropzone.tsx`, `CsvUploadComponents.test.tsx`)
- [ ] F-58 (P0) Plain-language words on manager pages (table in section 8). Keep technical names only on the Evaluation page. *(Manager views use plain labels and rule-based tooltips; final wording audit alongside M6/Valora confirmation open.)*
- [ ] F-59 (P1) **Action Center** page: "Best customers going quiet", "Likely to buy soon", "Sleeping customers" with reason and export.
- [ ] F-60 (P1) Customer profile: one-line plain reason for the forecast; forecast range.
- [ ] F-61 (P1) Evaluation page: model vs baselines, lift chart, backtest windows, limitations link. *(Holdout baselines and limitations link present; decile lift chart & rolling backtest window table await API exposure.)*
- [x] F-62 (P1) Empty, loading and error states on every page. Insights page must never look broken. (`LoadingState`, `ErrorState`, `EmptyState` across all workspace views)
- [ ] F-63 (P1) Show data-quality and model-confidence badges ("Small dataset", "Rule-based score"). *(Rule-based risk/segment badges implemented; small-dataset fitness badges await `F-25`.)*
- [x] F-64 (P1) First-time guide (3 steps) and glossary tooltips. (`FirstTimeGuideCard.tsx`, `GlossaryTerm.tsx`, `OnboardingAndGlossary.test.tsx`)
- [ ] F-65 (P1) Settings: currency, horizon, delete data, sign out. *(`ProfilePage` includes appearance/motion/password/sign-out; workspace currency, horizon & delete data controls await `F-08`/`F-17`.)*
- [x] F-66 (P1) Remove or clearly label placeholder rows on the landing page. (`LandingProductShowcase.tsx` uses `SampleCohortWorkbench`)
- [x] F-67 (P2) Mobile layout pass on all pages. *(Responsive mobile cards/nav & zero-overflow viewports verified in `app-flows.spec.ts`.)*
- [x] F-68 (P2) Accessibility pass (keyboard, contrast, labels, reduced motion). *(Verified via `AccessibilityAndMobile.test.tsx`, `ReducedMotionProvider.tsx`, Playwright keyboard/focus checks, and Lighthouse a11y `100`.)*
- [x] F-69 (P2) Keep landing page light; recheck bundle budget [Certain: baseline entry chunk about 687 KB]. *(Entry JS reduced from `686.95 kB` raw to `~110.5 kB` raw / `~36.1 kB` gzip; `LandingPage` lazy-loaded; enforced by `scripts/check_bundle_size.mjs` & CI.)*
- [ ] F-70 (P2) Test with 3–5 real small-shop owners; write down findings and fix the top 5 issues.

### M8 — Testing and quality gates (M, run alongside every milestone)
See section 9 for the full table.
- [x] F-71 (P0) Add Vitest + Testing Library + API mocking for frontend. (`frontend/vitest.config.ts`, `frontend/src/test/msw/`, 26 test files / 97 tests)
- [ ] F-72 (P0) Add Playwright end-to-end: sign up, upload sample CSV, see results, open a customer, delete dataset. *(Playwright suite in `frontend/e2e/app-flows.spec.ts` covers flows except delete dataset awaiting `F-17`.)*
- [ ] F-73 (P0) Backend tests for auth, workspace separation, upload limits, validation checks. *(47 backend pytest tests cover auth/isolation/CSV upload/contracts; `M3` validation report tests remain.)*
- [ ] F-74 (P0) ML tests: no future data in features, fixed seed gives same metrics, backtest windows never overlap. *(20 data-pipeline pytest tests verify leakage, non-overlapping rolling cutoffs, and gains; deterministic fixed-seed repeatability test pending.)*
- [ ] F-75 (P1) Coverage report in CI with a minimum (suggest 80% backend, 70% frontend [Guessing]).
- [ ] F-76 (P1) API contract fuzz test against the OpenAPI file.
- [ ] F-77 (P1) Accessibility check in CI (axe) on main pages.
- [ ] F-78 (P1) Migration test: upgrade then downgrade on an empty database. *(CI runs `alembic upgrade head`; automated `downgrade base` step pending.)*
- [ ] F-79 (P2) Load test on summary, customers and upload endpoints.
- [ ] F-80 (P1) Dependency and secret scanning in CI.

### M9 — Containers and CI/CD (M)
- [x] F-81 (P0) Backend image: pinned Python, multi-stage, non-root user, healthcheck. (`backend/Dockerfile`: `python:3.14-slim`, `appuser`, `/health`)
- [ ] F-82 (P0) Worker image (same code, different start command).
- [x] F-83 (P0) Frontend image: build static files, serve with a small web server; runtime API URL via config. (`frontend/Dockerfile`, `nginx.conf`, `40-vyora-env.sh`)
- [ ] F-84 (P0) `docker compose` for local use: web, api, worker, Postgres. Acceptance: fresh machine runs with the README only. *(Implemented for `db`, `migrate`, `api`, `web`, `seed` in `docker-compose.yml`; add `worker` after `F-29`/`F-82`.)*
- [ ] F-85 (P1) `.dockerignore` files; image size check; image vulnerability scan. *(Root `.dockerignore` present; image size & vulnerability scan remain open.)*
- [x] F-86 (P1) Migrations run as a separate one-off step, not hidden inside app start. (`migrate` service in `docker-compose.yml`)
- [ ] F-87 (P1) CI pipeline order: lint → tests → build images → scan → (main only) deploy to staging.
- [ ] F-88 (P2) Separate dev, staging and production settings.

### M10 — Deployment and operations (M)
- [ ] F-89 (P0) Choose hosting [Guessing, student-friendly]: static host for the website, container host for API and worker, Supabase (or any managed Postgres) for the database. Write the reason in an ADR.
- [ ] F-90 (P0) Production environment variables and secrets stored in the host, not in git.
- [ ] F-91 (P0) HTTPS everywhere, production CORS origin, security headers.
- [ ] F-92 (P0) Smoke test after deploy (health endpoint + landing page + login page).
- [ ] F-93 (P1) Error tracking (for example Sentry) and uptime check.
- [ ] F-94 (P1) Database backup and a tested restore.
- [ ] F-95 (P1) Rollback steps written and tried once.
- [ ] F-96 (P2) Custom domain.
- [ ] F-97 (P2) Basic usage metrics: jobs per day, failures, time to train.

### M11 — Documentation, final report and demo (M)
- [ ] F-98 (P0) Fill `docs/requirements` (user stories, acceptance criteria) and `docs/architecture` (diagram, data flow, data model).
- [ ] F-99 (P0) README rewrite: what it is, screenshots, quick start (Docker), status table, limitations.
- [ ] F-100 (P0) Model Card and Data Policy (approved) in docs.
- [ ] F-101 (P1) ADRs (short decision records): why Random Forest first, why this restructure, why this host, why rule-based vs trained churn.
- [ ] F-102 (P1) User guide with the CSV format, column examples and a sample file.
- [ ] F-103 (P1) Runbook: how to deploy, rollback, rotate secrets, fix a stuck job.
- [ ] F-104 (P1) Update slides: results, limitations, competitors, next steps. Fix slide/code mismatches.
- [ ] F-105 (P1) 5-minute demo script and a backup screen recording.
- [ ] F-106 (P1) Viva Q&A sheet (see Appendix).
- [ ] F-107 (P2) Release `v1.0.0` with tag, changelog and license file. Check the dataset licence and cite it. [Likely CC BY 4.0, please verify]

### M12 — Stretch ideas (only after v1.0.0)
- [ ] F-108 "What if" view: if we win back these customers, how much revenue?
- [ ] F-109 Scheduled re-training when a new file is added.
- [ ] F-110 Email-ready export for marketing tools.
- [ ] F-111 Product-level insights (needs product column).
- [ ] F-112 Team members per workspace.

---

## 6. CSV validation specification

Every check returns **Pass / Warn / Fail**, a plain message and a number. Thresholds are suggestions [Guessing]; the team should confirm from real data.

| Layer | Check | Fail when | Warn when | Message to user |
|---|---|---|---|---|
| File | Type and extension | not CSV/TSV text | — | "Please upload a .csv file." |
| File | Size | over limit (today 26M characters) | near limit | "File is too large." |
| File | Rows | zero rows or over row cap | — | "No data rows found." |
| File | Encoding | cannot be read | needed fallback | "We read this file as X. Check special characters." |
| File | Header | missing, empty or duplicate names | — | "Column names are missing or repeated." |
| Mapping | Customer ID | more than 95% empty | almost every row has a different ID | "Is this really the customer column?" |
| Mapping | Date | under 80% readable | under 98% readable, or day/month ambiguous | "We read '03/04/2011' as 3 April. Is that right?" |
| Mapping | Amount | under 80% numeric | decimal comma suspected | "Amounts look like 12,50. Choose comma as decimal?" |
| Mapping | Quantity x price mode | quantity or price not numeric | many negatives | "Check Quantity and Unit Price." |
| Rows | Rows dropped | over 50% dropped | over 20% dropped | "30% of rows were removed: 12% no customer ID, ..." |
| Rows | Duplicates | — | over 10% | "Many duplicate rows removed." |
| Rows | Future dates | — | any | "Some orders are dated in the future." |
| Rows | Outliers | — | extreme amounts | "A few very large orders may dominate results." |
| Rows | Cancellations | — | over 20% | "Many returns found; kept as negative revenue." |
| Fitness | Customers | under 100 | under 500 | "Too few customers for a fair test." |
| Fitness | Repeat buyers | none | under 10% | "Few customers bought more than once." |
| Fitness | History length | under 2x horizon | under 12 months | "Less than a year of history; seasonal effects may be missed." |
| Fitness | Currency | invalid code | several currencies suspected | "Mixed currencies can give wrong totals." |

Rules:
- Show the whole report **before** training starts. User must confirm on Warn. Fail blocks training.
- Save the report with the job so results always show how clean the input was.
- Never silently change meaning of data. Every change is counted and shown.
- Treat names and emails as personal data (section 10).

---

## 7. Machine learning specification

- **Target:** signed net revenue in the next `horizon_days` (default 90) after a cutoff date. Not lifetime value, not profit.
- **Features:** only data before the cutoff (recency, frequency, monetary, trends over last 30/90/180 days, tenure, return rate, average order value).
- **Splits:** time-ordered only. No random split. Rolling-origin backtest with 3+ windows. Final model refit on all data for the dashboard.
- **Models compared:** zero baseline, last-period baseline, rate baseline, Random Forest, gradient boosting, linear, two-step model, optional classic benchmark.
- **Metrics:** MAE, RMSE, median absolute error, rank correlation, decile gains/lift, calibration by decile, range coverage, segment-wise errors.
- **Reporting rule:** always show model next to best baseline; always show spread across windows.
- **Reproducibility:** fixed seeds, saved params, saved data hash, saved code version.
- **Known facts to explain honestly [Certain]:** 56–66% of customers spend zero in the target window; most importance sits on recent spend (`rev_last_180d` about 55.6%), so the model mostly extends recent behaviour; errors are largest for the best customers.

---

## 8. Plain-language wording (replace jargon on manager pages)

| Technical term | Plain wording |
|---|---|
| CLV / 90-day net revenue forecast | "Expected spend in the next 90 days" |
| MAE | "Average miss, in money" |
| RMSE | "Miss size, counting big misses more" |
| Baseline | "Simple guess we compare against" |
| RFM | "Recent, often, big spenders" |
| Recency | "Days since last order" |
| Churn risk | "Chance they stop buying" (label **rule-based** unless trained) |
| p_active | "Chance still buying" |
| Segments (Champions, Loyal, At Risk, Dormant) | Keep, add one-line meaning on hover |
| Cutoff date | "Date we pretend 'today' is, for fair testing" |
| Out-of-time test | "Tested on later months the model had not seen" |

Technical names stay on the Evaluation page for analysts, with tooltips.

---

## 9. Testing plan

| Type | Tool (suggested) | What it covers | Gate |
|---|---|---|---|
| Backend unit + API | pytest (exists) | routes, services, validation, signed money | CI required |
| Auth and isolation | pytest | no token, bad token, user A vs B | CI required |
| Migration | alembic up/down on empty DB | schema safe | CI required |
| Pipeline/ML | pytest (exists, extend) | no leakage, seeds, windows | CI required |
| Contract fuzz | schemathesis-style on OpenAPI | crashes and wrong shapes | CI |
| Frontend unit/component | Vitest + Testing Library | formatters, hooks, forms, states | CI required |
| End-to-end | Playwright | sign up → upload → results → delete | CI on main |
| Accessibility | axe | main pages | CI |
| Performance | Lighthouse CI + bundle budget (exist) | speed, size | CI |
| Load | k6 or Locust | summary, customers, upload | before release |
| Security | dependency + secret scan, headers check | known issues | CI |
| Docker smoke | compose up + health check | images run | CI on main |
| Manual UAT | checklist + 3–5 real users | usability | before release |

---

## 10. Security and privacy checklist
- [ ] Token verified on every protected route; short-lived tokens only.
- [ ] Every query scoped to workspace; tests prove it.
- [ ] Upload limits (size, rows, time) and rate limits.
- [ ] No secrets in git; rotate if one ever leaked.
- [ ] CORS limited to real origins; security headers on the website.
- [ ] Customer names and emails treated as personal data: store only if needed, allow delete, never log them.
- [ ] Export protected against spreadsheet formula injection.
- [ ] Error messages never reveal stack traces or file paths.
- [ ] Data retention rule written (how long uploaded data stays).
- [ ] Dataset licence and attribution included.

---

## 11. Operations checklist
- [x] Health endpoint checks DB. (`backend/app/api/routes/health.py` queries `SELECT 1`)
- [ ] Structured logs with request ID.
- [ ] Error tracking and uptime alert.
- [ ] Daily DB backup; restore tested once.
- [ ] Job failures visible in the UI and logs.
- [ ] Release process: tag → build → staging smoke test → production → smoke test.
- [ ] Rollback written and tried.

---

## 12. Risk register
| Risk | Chance | Impact | Plan |
|---|---|---|---|
| Model does not clearly beat baselines | High [Certain from current numbers] | Medium | Claims Policy; two-step model; show lift/gains; honest limits |
| Restructure breaks working features | Medium | High | Option B first; tests before moving; small PRs |
| Data isolation bug leaks data | Medium | High | Tests for every route; row-level security as backup |
| Training takes too long on big files | Medium | Medium | Row cap, worker, progress, timeouts |
| Free hosting limits or sleeps | Medium | Medium | Document limits; keep local Docker demo ready |
| Team members not aligned on claims | Medium | Medium | Claims Policy and ADRs; one Q&A sheet |
| Scope too big | High | High | Do P0 first, then P1; stretch only after v1.0.0 |

---

## 13. Suggested order and effort

| Order | Milestone | Size | Notes |
|---|---|---|---|
| 1 | M0 Stop the bleeding and decide | S | Do first, small but important |
| 2 | M1 Restructure foundation | L | Before new features |
| 3 | M2 Auth and isolation | M | Needs M1 schema |
| 4 | M3 CSV validation v2 | M | Can start with M1 |
| 5 | M4 Jobs and model registry | M | Needs M1 |
| 6 | M5 ML v2 | L | Needs M3, M4 |
| 7 | M6 API v2 | M | Alongside M5 |
| 8 | M7 Frontend and UX v2 | L | After M6 routes exist |
| 9 | M8 Testing | M | Keep adding in every step |
| 10 | M9 Containers and CI/CD | M | Can start after M4 |
| 11 | M10 Deployment and operations | M | After M9 |
| 12 | M11 Docs, report, demo | M | Write docs as you go; finish last |
| 13 | M12 Stretch | — | Only after v1.0.0 |

If time is short, keep this minimum: **M0, M2, M3, M5 (F-34 to F-36, F-41, F-48), M7 (F-56 to F-59), M8 (F-71 to F-73), M9 (F-81 to F-84), M10 (F-89 to F-92), M11 (F-98 to F-100).**

---

## 14. Definition of done for the whole project (v1.0.0)
- A logged-in user uploads a CSV and sees only their own data.
- The upload shows a clear validation report before training.
- Results show the model next to baselines across several time windows, with honest limits and a Model Card.
- Manager pages use plain words; analyst pages keep technical metrics.
- Action Center gives lists that a shop owner can act on and export.
- `docker compose up` works from the README on a fresh machine.
- CI runs backend tests, frontend tests, end-to-end test, lint, build, size budget, scans.
- The app is deployed over HTTPS with a health check, backups and a rollback plan.
- README, slides, docs and code all say the same thing.

---

## Appendix A — Viva Q&A cheat sheet (short answers)
- **What does it do?** Turns past orders into a 90-day spending forecast per customer, with action lists and honest accuracy.
- **Is it lifetime value?** No. It is a 90-day signed net-revenue forecast. Not profit.
- **Who uses it?** Small and medium online shops with customer IDs on orders; wholesale buyers included.
- **Other platforms?** Yes (Klaviyo, Lifetimely, Peel, Retina Go and others). We are a smaller, CSV-based, transparent version; we do not claim to be better.
- **Why Random Forest first?** Handles uneven data, little setup, easy to explain; we compare it against baselines and other models. (Only claim the models you actually tested.)
- **Is churn ML?** Only if the trained churn model (F-39) is done; otherwise say "rule-based score".
- **How do you avoid leakage?** Features use data before the cutoff only; time-ordered splits; tests check it.
- **What data was removed?** Rows without customer ID (22.8% on the UCI dataset, about 14% of signed revenue) [Certain]; other removals are counted in the validation report.
- **Biggest weakness?** One dataset and one season so far; backtests and a second dataset address this.

## Appendix B — Numbers to remember [Certain]
- Test MAE: model £382.65 vs "last 90 days" baseline £402.97.
- Zero-spend share of customers in target window: 56%–66%.
- Rows without customer ID in the UCI data: 22.8%.
- Upload size limit today: 26,000,000 characters; no row limit.
