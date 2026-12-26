# Vyora release validation, 26 December 2026

## Frontend UX & transition follow-up (26 December 2026)

Commits `956a810` and `7f3e382` upgraded cross-scene transitions (`SceneTransitionCurtain` / `VyoraCurtainChrome` / `ExperienceShell`), refined Stage/workspace visual craft (`LandingHero`, `LandingProblemSection` native WAAPI FLIP, `DepthBand`, `LandingClvValueSection`, `LandingProductShowcase`, `SampleCohortWorkbench`, `LandingRetentionSection`, `LiveOverviewView`, `Card`, `AppHeader`, `CustomCursor`), and redesigned `LandingFooter` into a viewport-safe 4-band monograph closing cover with brushed vertical-gradient `VYORA` typography and feathered `userSpaceOnUse` hover sheen.

- **E2E regression fixed (`7f3e382`):** Playwright test `app-flows.spec.ts:657` asserts `0` elements matching `[aria-hidden="true"].fixed.inset-0` to guard against stuck curtains/loaders. Moved `.vyora-stage-grain` from a DOM `<div>` to a CSS `::after` pseudo-element on `LandingView` without modifying the test assertion.
- **Checks run locally (Windows, Node 24):**
  - ESLint (`npm --prefix frontend/web run lint`): passed (`0` errors).
  - Production build (`npm --prefix frontend/web run build`): passed (`1.75 s`).
  - Bundle size (`npm --prefix frontend/web run check:size`): passed — Entry JS `45.16 kB` gzip (`82.32 kB` limit, `37.16 kB` headroom), `DotGrid` `5.64 kB`, `vendor-recharts` `123.22 kB`, `vendor-gsap-lenis` `50.95 kB`, PWA icon `23.48 kB`; all lazy-isolation and preload guards passed.
  - Vitest (`npm --prefix frontend/web test`): **33/33 files, 147/147 passed** (`45.34 s`) prior to the `domAnimation`-safe WAAPI FLIP swap; **3/3 targeted files, 15/15 passed** (`CustomCursor`, `LandingMotion`, `SceneTransitionCurtain`) afterward.
  - Playwright E2E (`npm --prefix frontend/web run test:e2e`): **6/6 passed** (`40.9 s`).
  - Visual browser check (`http://localhost:5173`): confirmed `LandingFooter` fits fully with no clipping across `1440×800` (`708px` footer, `92px` clearance, `160px` `VYORA`), `1536×735` (`695px` footer, `40px` clearance, `147px` `VYORA`), and `1150×783` (`692px` footer, `91px` clearance, `157px` `VYORA`), plus smooth hover sheen on `VYORA`.
- **Not run in this pass:** Backend pytest, `stack-smoke.mjs` (requires disposable Compose stack + `SUPABASE_JWT_SECRET`), and repo-wide Prettier (`format:check` reported Windows CRLF warnings). Historical 22–23 December backend/CI checkpoints below remain unchanged.

## Production readiness follow-up (23 December 2026)

PR #75 merged at `de4f852`. [Main CI](https://github.com/gajjaryash19/capstone-01/actions/runs/51244917874) passed. The production-readiness branch continues the deployment and recovery checks without changing the model or the earlier submission package.

- `b85d3ea` added browser preflights and all three documentation endpoints to the deployment checks. Nine regression tests passed. A local production-mode FastAPI server returned 200 for the trusted preflight, 400 for the untrusted origin, 401 without authentication and 404 on all documentation routes.
- `eb73d52` added the [disposable recovery drill](../guides/DEPLOYMENT_AND_HOSTING.md#disposable-ci-drill). PostgreSQL 17 restored a synthetic fixture with a signed total of -12.50 and checked restricted access. A negative run with row security disabled on audit_logs failed with exit 3. The fresh database and probe role were absent afterward. The final successful local drill took four seconds. This figure applies only to that fixture.
- `7c101bc` added the missing Compose settings to both hosted examples. Static checks confirmed the standalone and Compose origins match and all three services have separate database placeholders. CI also renders both examples.

The 48 verified IDs remain unchanged. F-87 to F-94 still require evidence from the relevant hosted environments where indicated in the [audit](ROADMAP_AUDIT.md). No live credentials, customer data or external destinations were used in the drills.

## Submission checkpoint on final-submission

PR #73 merged at `b440cda`. [Main CI](https://github.com/gajjaryash19/capstone-01/actions/runs/51054829574) passed backend, frontend and Docker checks. There were no open PRs at resumption. Earlier results below refer to their named revisions.

- **Browser regression**. The Playwright fixture intercepted port 4173 even when the configured preview used 4197. The recorded login failed with a Supabase setup warning. After `15eacb8`, lint and formatting passed on the changed spec and all six Chromium tests passed on 4197 in 49.5 seconds.
- **ML cross-check**. The supplied workbook matched the prior UCI input byte for byte by SHA-256 (`bcbe73b35f5b7babf197fb0cb983a11f5d9ff929078d4aa53d171b1f2df2e980`). Independently averaging absolute signed-revenue errors from 5,253 saved backtest rows gave GBP 386.99 for the forest and 404.94 for prior spend. The top 1,051 by forest prediction accounted for 72.30% of actual revenue. Mean signed error was GBP -168.50, so aggregate budgeting needs caution.
- **Presentation**. [Offline materials](../demo/DEMO_AND_VIVA_GUIDE.md) at `1fdd67d` passed Chromium navigation and playback. All eight slides fit 1366 x 768, 1440 x 900 and 1920 x 1080. Text extraction confirmed eight separate PDF pages. The 29.36-second silent fallback uses synthetic browser fixtures.
- **Decision**. Suitable for academic demonstration. Production sign-off remains open. See the [audit](ROADMAP_AUDIT.md) for the two partial, eight external and three administrative or manual IDs. GitHub reported protected main with no check contexts in the branch summary. Confirm effective rules and ownership before release. The repository had no tags or GitHub releases. Add version and release date to citation metadata only when published. Confirm the declared MIT license with the owners before distribution.

## Archive from 22 December 2026

## Continuation on PR #73

The prior checkpoint was `427fea3`. The remote merge `e8e597b` removed tracked coverage output. All three hosted jobs were green before continuation. The original results below remain a record of that checkpoint.

### Container integration

The worker now receives the same production origin settings as the API. The backend image creates the artifact mount point before switching to its non-root user. [Actions run 51048872557](https://github.com/gajjaryash19/capstone-01/actions/runs/51048872557) ran the new browser test against the web, API, PostgreSQL and worker containers. The migration ran first. Two synthetic uploads passed through the authenticated HTTP endpoint. For each job the test checked the worker hostname, queried health during processing and read the model from the API container, matching its size and SHA-256 against the database.

Chromium then switched datasets, saved USD, verified persistence after reload, deleted the second dataset with HTTP 204 and reloaded to confirm the first remained in GBP. A disposable test session and simulated identity lookup isolate Supabase. Dataset requests use real HTTP. Local Windows verification used separate Uvicorn and worker processes, a Vite preview and PostgreSQL 17. Docker verification ran on GitHub. The first Compose attempt failed because the test issuer was absent. The fixture now supplies a loopback issuer.

The first log assertion exposed a missing version prefix on nested FastAPI routes. [Actions run 51050722606](https://github.com/gajjaryash19/capstone-01/actions/runs/51050722606) verified two correlated HTTP 202 responses, 21 and 19 health probes, the browser workflow, image budgets and both Trivy scans. The API logs method, route template and status. Unknown paths use a placeholder. Tests check that query strings and customer identifiers stay out of the application logs.

### Regression and performance

The continuation passed 223 pytest cases at 93.55% combined coverage, both OpenAPI snapshots, secret scanning and migration through 0009. The secret scanner now prunes excluded dependency trees before descending into them. A new fixture verifies that sibling source directories remain covered. The local deployment smoke passed. The 50-request load smoke at concurrency 10 averaged 80.4 ms with 310.3 ms p95 against the 500 ms limit.

The frontend passed 141 Vitest tests in 32 files at 70.39% line coverage and six Playwright cases, including a cold mobile sandbox jump. The initial full Vitest run reported an unhandled Lenis rejection despite passing assertions. The provider now retains native scrolling without ResizeObserver. A later hosted run exposed an asynchronous timeout after a transition unmounted. The curtain now cancels pending work on teardown. A regression releases and reacquires a hold immediately before unmount. The full local rerun exited successfully. ESLint, Prettier, TypeScript, Vite and size checks passed. After the curtain fix the entry compressed to 38,779 bytes against 84,295.

Mobile startup skips the desktop artwork, curtain animation and smooth scrolling engine. Interaction starts loading offscreen sections. A pending anchor is cancelled on a new destination or unmount. The final local Lighthouse run on `55c48e0` missed the timing gates. Landing scored 0.77 to 0.78 with 334 to 364 ms blocking, down from the original standalone 535 to 600 ms. Largest contentful paint was 4.29 to 4.31 seconds. Login scored 0.77 to 0.81 with 296 to 427 ms blocking. All six runs had 1.00 accessibility and zero layout shift. The landing trace no longer fetched the GSAP and Lenis vendor bundle before interaction. Long tasks remained in React startup and browser work. See [PR #73](https://github.com/gajjaryash19/capstone-01/pull/73) for the final timings and hosted checks. No gate or Lighthouse settings changed.

### Model evidence

The public [UCI Online Retail II workbook](https://archive.ics.uci.edu/dataset/502/online+retail+ii) produced 806,150 cleaned lines. The first isolated run passed `rerun_local.py --verify-db-import`. A second run from a local clone at `b81e538` reused the same cleaned lines. All CSVs matched byte for byte. All 5,852 customer forecasts agreed to the penny, with differences below 0.00000000001 GBP before rounding. The second run recorded the commit. Its Git status field is null. A separate Git check found no source changes in the clone. Both backend dry runs reconciled 16,414,559.09 GBP of historical revenue and 3,080,486.53 GBP of predicted revenue without committing database changes.

The [v2 report](../data/model_evaluation_report.md) covers three rolling origins and 5,253 final test customers. Random Forest MAE was 386.99 GBP against 404.94 for the previous 90 days. Gradient boosting had the lowest MAE at 381.44. Historical rate had the lowest RMSE at 1,885.14. The production model remains Random Forest. See [second_dataset_validation.md](../data/second_dataset_validation.md) for subsequent real-dataset external benchmarks (`hm_54k` and `avs_52k`).

## Original QA checkpoint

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
