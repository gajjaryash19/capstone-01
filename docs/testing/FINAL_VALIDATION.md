# Vyora release validation, 22 December 2026

The QA branch starts at `87913dc` on main, after PRs #71 and #72. Application fixes end at `67a9c2e`. Test changes end at `ffdfa0a`. Windows, Python 3.14.6, PostgreSQL 17 on loopback, Node 24.24.0 and Chromium were used locally. Tests used disposable schemas, synthetic orders and temporary artifact directories. CI uses PostgreSQL 16.

## Results

| Suite | Baseline passed / collected | Final passed / collected | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| pytest 9.2.0 | 208 / 208 | 220 / 220 | 0 | 0 |
| Vitest 5.1.2 | 136 / 136 | 138 / 138 | 0 | 0 |
| Playwright | 4 / 4 | 5 / 5 | 0 | 0 |

pytest.ini selects backend/tests and ml/tests. The older copies in tests and data-pipeline/tests overlap these suites and were excluded from the counts by the repository's existing discovery settings. The baseline had no pytest warnings. The longest case in both diagnostic runs combined request IDs, caching, CSV sanitization and secret scanning (60.33 s before, 46.19 s after). Other slow paths included rolling validation and workbook reruns. Vitest reported jsdom limitations for canvas, scrolling and navigation in both runs. Playwright logged terminal color warnings. Recent main CI runs were green at inspection.

### Module coverage

Each pair shows baseline and final percentages. Line rates use executed statements alone. Branch rates use executed branch destinations alone. pytest-cov 7.1.0 collected backend, clv_core and ml/src with branch tracing. The production rows exclude test code when calculating the percentages from coverage.py JSON. The configured CI gate includes backend tests and combines statements and branch destinations. No collection or threshold settings changed.

| Module | Lines before / after | Branches before / after | Evidence |
| --- | ---: | ---: | --- |
| backend/app | 92.95 / 92.95 | 76.67 / 76.67 | Auth, expiry, tenant isolation, request IDs, API errors |
| backend/app/api | 92.98 / 92.98 | 88.89 / 88.89 | Contract fuzzing and dashboard alias |
| backend/app/db | 95.15 / 95.15 | 68.18 / 68.18 | Constraints, rollback, RLS, migration round trip |
| backend/app/services | 91.14 / 91.14 | 76.65 / 76.65 | Caches, datasets, forecasts, products, CSV exports |
| CSV upload service | 90.91 / 90.93 | 74.29 / 74.29 | Mapping, limits, currency, quoted records |
| Worker | 98.18 / 98.18 | 86.36 / 86.36 | Competing claims, cancellation, retry, scheduling, cleanup |
| clv_core | 96.85 / 96.86 | 85.94 / 86.08 | Signed ledger, RFM, temporal separation and segmentation |
| clv_core/models.py | 96.76 / 96.76 | 84.04 / 84.04 | Forest, Ridge, BG/NBD, Gamma-Gamma, intervals, rank, lift, bootstrap, drivers |
| ml/src | 87.34 / 87.34 | 76.81 / 76.81 | Offline pipeline, reproducibility, rolling evaluation, handoff |
| Frontend | 70.34 / 70.39 | 59.68 / 59.72 | React Testing Library, MSW and V8 coverage |

The baseline CI file set had 6,101/6,361 lines and 948/1,180 branches. The expanded diagnostic run had 6,143/6,403 lines and 950/1,182 branches before the final three dashboard assertions. Those assertions passed separately in the same short-history test. The API table combines both observations.

## Defects and regression evidence

- **846b962**. Preview counted physical lines in quoted fields after non-comma separators. Tab, pipe and semicolon cases reported three rows for two orders while comma passed. The counter now uses the detected delimiter. All seven CSV upload cases passed, including BOM, Unicode and embedded commas.
- **5c7a081**. Four PostgreSQL cases verify unique email per workspace, duplicate primary keys, missing parents and required fields. A preceding role change rolls back on failed commit. An independent session verifies that deletion cascades only inside the selected workspace. An initial test used a driver attribute unavailable in psycopg2. The test now checks its PostgreSQL error code.
- **0afa8f1**. Two customers out of thirteen capture one third of net revenue. Premature rounding produced 2.166 instead of 2.167 for lift. The service now divides before rounding and matches all ten offline deciles.
- **67a9c2e**. Empty and all-missing date columns silently passed the observation guard because comparisons with NaT are false. Both cases now raise ValueError. Leap-day coverage also verifies the last included day.
- **d52edb9**. Viewer controls and a failed settings update followed by retry verify permissions, retained currency and alert recovery.
- **257f934**. Chromium exercises cancellation and retry from upload history, checks the request sequence and waits for completion.
- **ffdfa0a**. A successful short-history forecast now verifies equality of both dashboard summary responses.

## API inventory

All 26 published operations across 24 paths returned a successful response at least once. A local TestClient observer recorded method, path template, status and test name. The table lists one successful case per operation. The seeded OpenAPI test also exercises all operations with boundary inputs, checks protected routes without credentials and verifies response headers and error envelopes. Hidden compatibility mounts are outside this inventory.

| Operation | Observed HTTP status codes | Example pytest case |
| --- | --- | --- |
| `GET /` | 200 | `test_root_endpoint` |
| `GET /api/v1/actions` | 200, 401, 404, 422 | `test_verified_viewer_editor_roles_and_revocation` |
| `GET /api/v1/audit-logs` | 200, 401, 422 | `test_verified_viewer_editor_roles_and_revocation` |
| `GET /api/v1/customers` | 200, 401, 422 | `test_customer_search_sort_detail_and_404_contract` |
| `GET /api/v1/customers/{customer_id}` | 200, 401, 404 | `test_customer_search_sort_detail_and_404_contract` |
| `GET /api/v1/dashboard/summary` | 200, 401, 422 | `test_csv_analyze_short_history_falls_back_cleanly_and_404_unknown_job` |
| `GET /api/v1/datasets` | 200, 401 | `test_verified_viewer_editor_roles_and_revocation` |
| `PATCH /api/v1/datasets/{dataset_id}` | 200, 401, 403, 404, 422 | `test_enqueue_and_process_due_scheduled_retrain` |
| `DELETE /api/v1/datasets/{dataset_id}` | 204, 401, 403, 404 | `test_owner_switch_currency_and_delete_one_dataset` |
| `GET /api/v1/datasets/{dataset_id}/export/customers.csv` | 200, 401, 404 | `test_export_scopes_and_csv_quoting` |
| `GET /api/v1/health` | 200, 422 | `test_openapi_contract_fuzz_no_500s_and_valid_error_envelopes` |
| `GET /api/v1/model-evaluation` | 200, 401, 404 | `test_endpoint_aliases_and_validation_errors_are_consistent` |
| `GET /api/v1/model/evaluation` | 200, 401, 404 | `test_verified_viewer_editor_roles_and_revocation` |
| `GET /api/v1/model/runs` | 200, 401, 404, 422 | `test_verified_viewer_editor_roles_and_revocation` |
| `GET /api/v1/summary` | 200, 401, 404, 422 | `test_verified_viewer_editor_roles_and_revocation` |
| `GET /api/v1/system` | 200 | `test_system_endpoint` |
| `GET /api/v1/uploads` | 200, 401 | `test_per_user_isolation_and_non_destructive_uploads` |
| `POST /api/v1/uploads/analyze` | 202, 401, 422, 429 | `test_enqueue_and_process_due_scheduled_retrain` |
| `POST /api/v1/uploads/preview` | 200, 401, 422 | `test_csv_preview_suggests_mapping_and_rejects_empty` |
| `GET /api/v1/uploads/{job_id}` | 200, 401, 404 | `test_per_user_isolation_and_non_destructive_uploads` |
| `POST /api/v1/uploads/{job_id}/cancel` | 200, 401, 404 | `test_worker_cancel_retry_export_runs_schedule_and_team_sharing` |
| `POST /api/v1/uploads/{job_id}/retry` | 202, 401, 404 | `test_worker_cancel_retry_export_runs_schedule_and_team_sharing` |
| `DELETE /api/v1/workspace` | 200, 401 | `test_workspace_delete_is_scoped_repeatable_and_invalidates_cache` |
| `GET /api/v1/workspace/members` | 200, 401 | `test_verified_viewer_editor_roles_and_revocation` |
| `POST /api/v1/workspace/members` | 201, 401, 422 | `test_verified_viewer_editor_roles_and_revocation` |
| `DELETE /api/v1/workspace/members/{member_id}` | 204, 401, 404 | `test_verified_viewer_editor_roles_and_revocation` |

## Integration, performance and scope

- The existing PostgreSQL tests exercised owner, viewer and editor access, revocation and database row policies with independent sessions. The worker tests covered lock contention, scheduled retraining, job stages and rollback of model publication. The service tests compared stored customer data with filtered results and exports. These are functional checks. Query plans, query-count budgets and sustained authenticated load remain unmeasured.
- A separate local Chromium exercise served the production build with Uvicorn on loopback. Only the external identity exchange was simulated. FastAPI validated a short-lived local test token and persisted both sample uploads to PostgreSQL. The built-in dataset triggered a small-history warning (422 rows, 40 customers). The script acknowledged it, waited for training, downloaded the prediction CSV, visited segmentation and evaluation, searched for CUST-021, opened the detail, trained a second dataset, saved USD, switched datasets and deleted the second dataset (HTTP 204). The first attempts missed the warning acknowledgement and used the wrong selector for Inspect. The corrected local exercise completed. This script is separate from the five repeatable mocked Playwright cases.
- The mocked suite includes login, logout, guarded navigation, upload, job retry, customer drill-down, settings, dataset deletion, keyboard access, themes and reduced motion. Layout checks include 375 x 812 and 1440 x 900. Axe reported no violations on login and profile under the existing rule set, which disables color contrast. Live Supabase, email delivery, other browser engines, assistive technology and full browser-based collaborator invitation flows remain unverified.
- Local Alembic upgrade, both published OpenAPI snapshots, secret scan (zero findings), deployment smoke and load smoke passed. With 50 requests and 10 workers, mean latency was 80.3 ms and p95 was 296.9 ms against 500 ms. This smoke test does not measure training latency. npm ci, Prettier, ESLint, tsc, Vite and bundle checks passed. Entry gzip was 38,621 bytes against 84,295 bytes.
- No production Python module with executable statements was entirely missed by the diagnostic run. Partial coverage includes CLI bootstrap and import errors, cache eviction, RLS setup, parser fallback, dataset settings errors, fit failures and offline command-line paths. The frontend reached the required 70% line gate. The preferred 80% remains open, largely in DotGrid, SceneTransitionCurtain, LandingNav, LineSidebar, CustomCursor and VyoraLoader. The one-line CustomerProfile, Customers, Evaluation, Insights, Overview, Predictions and Segments route wrappers had zero Vitest hits. Chromium navigation is measured separately. Browser graphics, transitions and error paths require additional scenarios.
- Docker was unavailable locally. The hosted workflow builds both images, enforces 1.5 GiB backend and 200 MiB frontend budgets and scans for fixable critical vulnerabilities with Trivy. See the PR checks for the authoritative hosted result.

## Local performance exception

The exact CI pytest command passed all 220 tests and reported 93.45% combined coverage against 80% (baseline 93.48%). Its collection overlapped the last test-only edit. Use the separate production rates above and the hosted run for a clean checkout.

Local `npm run lhci` failed. During concurrent training the landing page recorded a performance score of 0.69 and 528 ms total blocking time. With other QA jobs stopped, the same Chromium build scored 0.67 to 0.69 and recorded 535 to 600 ms blocking time on the landing page. The limits are 0.80 minimum and 250 ms maximum. Login blocking time was 260 to 266 ms. Both pages scored 1.00 for accessibility with zero layout shift. Lighthouse attributed long tasks to React, script execution and layout. The frontend production code is unchanged from main. Local timing remains a performance risk. No thresholds, timing settings or UI behavior were changed to obtain a pass.
