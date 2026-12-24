# Vyora roadmap audit

The supplied roadmap contains 39 groups covering 61 unique feature IDs plus one unnumbered workbook task. After local and CI verification 31 groups meet every listed criterion. Grouped IDs use the order of the supplied descriptions where the document gives no separate definition. Complete refers to the stated local deliverable. Hosted configuration is assessed separately.

48 complete, 2 partially complete, 0 implemented but unverified, 8 blocked by external dependency, 3 manual or administrative tasks, 0 missing. These totals cover the 61 numbered IDs. The separate workbook task also passed.

The original checkout already included owner isolation, worker publication, signed model evaluation, saved mappings, analytics, CI checks, hosting notes and presentation material. The main discrepancies were two holdouts labeled rolling, synthetic-only validation, missing campaign addresses, lookup cache keys, retained retraining copies, an optional monitoring SDK absent from the image and lower coverage floors.

Source names refer to backend/app, its services and API routes, clv_core/models.py, ml/src or frontend/web/src. Test stems denote test_NAME.py or NAME.test.ts(x). The final column distinguishes follow-up deployment checks from gaps.

| ID | Status | Deliverable | Implementation | Evidence | Follow-up |
|---|---|---|---|---|---|
| F-14 | COMPLETE AND VERIFIED | RLS on 12 tables | db/rls.py apply_rls_policies, migration 0009 | security_and_upload_enhancements, workspace_sharing | Verify hosted role privileges before launch |
| F-15 | COMPLETE AND VERIFIED | Shared admission | core/rate_limit.py enforce_upload_rate_limit | release_admission | Preview throttling stays local |
| F-16 | COMPLETE AND VERIFIED | Production CORS and docs | main.py create_app, core/config.py | security_and_upload_enhancements | Set exact deployed origins |
| F-17 | PARTIALLY COMPLETE | Account erasure | dataset_service.delete_user_workspace, WorkspaceActivityAndDangerZone | security_and_upload_enhancements, release_storage | Owned data removed. Supabase admin must remove identity and reconcile invitations |
| F-18 | COMPLETE AND VERIFIED | Activity history | dataset_service, csv_upload_service record_audit_event | workspace_sharing, security_and_upload_enhancements | Check hosted log access |
| F-27 | COMPLETE AND VERIFIED | Saved mappings | csv_upload_service.save_column_mapping_preset, ColumnMappingForm | security_and_upload_enhancements | None |
| F-28 | COMPLETE AND VERIFIED | Mixed currencies | csv_upload_service.preview_csv, UploadValidationReportCard | security_and_upload_enhancements | Warning only. No currency conversion |
| F-29 | COMPLETE AND VERIFIED | Background training | worker.process_one_queued_job, routes/uploads.py | worker_retrain, release_worker | Enable external worker in hosting |
| F-82 | COMPLETE AND VERIFIED | Container isolation | docker-compose.yml, scripts/worker_smoke.py | Actions [51048872557](https://github.com/gajjaryash19/capstone-01/actions/runs/51048872557) | Health probes during processing, worker hostname, artifact size and SHA-256 checked from the API |
| F-84 | COMPLETE AND VERIFIED | Container isolation | docker-compose.yml, scripts/worker_smoke.py | Actions [51048872557](https://github.com/gajjaryash19/capstone-01/actions/runs/51048872557) | Health probes during processing, worker hostname, artifact size and SHA-256 checked from the API |
| F-30 | COMPLETE AND VERIFIED | Progress stages | csv_upload_service._update_job_stage, models._notify | release_worker, CsvUploadComponents | Short histories may omit evaluation |
| F-31 | COMPLETE AND VERIFIED | Artifacts and run history | csv_upload_service.process_csv_upload_job, evaluation_service, EvaluationDiagnosticsSection | release_storage, worker_retrain, roadmap_sections_3_to_9 | Check hosted artifact persistence |
| F-32 | COMPLETE AND VERIFIED | Artifacts and run history | csv_upload_service.process_csv_upload_job, evaluation_service, EvaluationDiagnosticsSection | release_storage, worker_retrain, roadmap_sections_3_to_9 | Check hosted artifact persistence |
| F-33 | COMPLETE AND VERIFIED | Cancel and retry | cancel_upload_job, reset_job_for_retry, CsvUploadView | release_worker, roadmap_sections_3_to_9 | None |
| F-36 | COMPLETE AND VERIFIED | Ridge and repeat purchase benchmarks | models.fit_ridge_baseline, fit_predict_bgnbd_gamma_gamma | roadmap_sections_3_to_9, phase3_analytics | None |
| F-37 | COMPLETE AND VERIFIED | Ridge and repeat purchase benchmarks | models.fit_ridge_baseline, fit_predict_bgnbd_gamma_gamma | roadmap_sections_3_to_9, phase3_analytics | None |
| F-38 | COMPLETE AND VERIFIED | Temporal trials | models.tune_random_forest_temporal | phase3_ml, roadmap_sections_3_to_9 | None |
| F-39 | COMPLETE AND VERIFIED | Purchase classification vs rules | models.evaluate_purchase_classifier_vs_rules, EvaluationDiagnosticsSection | roadmap_sections_3_to_9, EvaluationDiagnosticsSection | Keep rule tiers labeled |
| F-40 | COMPLETE AND VERIFIED | Intervals and coverage | models.compute_conformal_half_width, predict_with_conformal_intervals, predict_with_intervals, LiveCustomerProfileView | roadmap_sections_3_to_9, release_analytics | Live uploads use validation split-conformal 80% intervals; coverage is empirical |
| F-41 | COMPLETE AND VERIFIED | Gains, lift and ranking | models.compute_gains_and_lift, compute_spearman_rank, EvaluationDiagnosticsSection | release_analytics, EvaluationDiagnosticsSection | Requires positive net denominator |
| F-61 | COMPLETE AND VERIFIED | Rolling origins | models._rolling_backtest, evaluation_service, EvaluationDiagnosticsSection | phase3_analytics, EvaluationDiagnosticsSection | Retrain older snapshots for new windows |
| F-42 | COMPLETE AND VERIFIED | Bootstrap comparison | models.bootstrap_model_vs_baseline, EvaluationDiagnosticsSection | release_analytics, roadmap_sections_3_to_9 | None |
| F-43 | COMPLETE AND VERIFIED | Drivers and insufficient history | models.compute_permutation_drivers, LiveCustomerProfileView | release_analytics, LiveCustomerProfileView | None |
| F-44 | COMPLETE AND VERIFIED | Drivers and insufficient history | models.compute_permutation_drivers, LiveCustomerProfileView | release_analytics, LiveCustomerProfileView | None |
| F-47 | COMPLETE AND VERIFIED | Drift warnings | drift_service.detect_upload_drift, csv_upload_service | release_analytics | Requires comparable prior upload |
| F-46 | BLOCKED BY EXTERNAL DEPENDENCY | Independent validation | validate_second_dataset.run_validation | phase3_analytics, roadmap_sections_3_to_9 | Public H&M (54,431 real buyers) and Acquire Valued Shoppers (51,942 real buyers) stress tests are documented in docs/data/second_dataset_validation.md, but lack verified unscaled currency, native invoice IDs, or complete uncensored returns together. Supply an authorized real single-currency export with returns and provenance to close F-46 |
| F-50 | COMPLETE AND VERIFIED | Request correlation | main.py, core/logging.py | test_api, Actions [51050722606](https://github.com/gajjaryash19/capstone-01/actions/runs/51050722606) | Correlates container access log and response. Local 200, 401, 404 and 500 cases verify sanitized templates |
| F-52 | COMPLETE AND VERIFIED | OpenAPI sync | scripts/check_openapi.py, docs/api/openapi.json | openapi_check | None |
| F-53 | COMPLETE AND VERIFIED | Safe server CSV | routes/datasets.py, CustomersDirectoryView | release_boundaries, workspace_sharing | None |
| F-54 | COMPLETE AND VERIFIED | Dashboard cache | summary_service, invalidate_owner_summary_cache | release_boundaries, workspace_sharing | None |
| F-70 | MANUAL TASK | Owner usability | docs/testing/SHOP_OWNER_SESSIONS.md | No participant data | Recruit 3 to 5 owners and fix and retest top five observed issues |
| F-72 | COMPLETE AND VERIFIED | Dataset management | frontend/web/e2e/stack-smoke.mjs | Compose and Chromium, Actions 51048872557 | Two real worker jobs, switch, save currency, reload, delete, reload. External identity simulated |
| F-75 | COMPLETE AND VERIFIED | Backend and frontend coverage | .github/workflows/ci.yml | pytest and Vitest coverage | Monitor 80 and 70 percent floors |
| F-76 | COMPLETE AND VERIFIED | Backend and frontend coverage | .github/workflows/ci.yml | pytest and Vitest coverage | Monitor 80 and 70 percent floors |
| F-77 | COMPLETE AND VERIFIED | Contract fuzzing | docs/api/openapi.json, CI pytest | openapi_contract_fuzz | None |
| F-78 | COMPLETE AND VERIFIED | Automated axe checks | frontend/web/e2e/app-flows.spec.ts | Playwright | Existing color contrast exclusion limits scope |
| F-79 | COMPLETE AND VERIFIED | Image budgets and critical CVEs | CI docker-build-check | Actions run 50805064057 | Both image budgets and critical scans passed |
| F-80 | COMPLETE AND VERIFIED | Local load budget | scripts/load_smoke.py | 50 requests at concurrency 10 | Repeat against authorized staging |
| F-85 | COMPLETE AND VERIFIED | Secret checks | scripts/check_secrets.py | roadmap_sections_3_to_9, CI | None |
| F-89 | COMPLETE AND VERIFIED | Hosting choice | docs/guides/DEPLOYMENT_AND_HOSTING.md | Design review only | Proposed Cloudflare Pages, Linux VM with shared volume, Supabase. Verify hosting before launch |
| F-87 | BLOCKED BY EXTERNAL DEPENDENCY | Hosting, HTTPS, secrets, alerts and deploy smoke | environment examples, core/observability.py, scripts/deploy_smoke.py | settings, deployment smoke with trusted and denied origins | Provision separate environments and secrets, verify TLS, send sanitized staging event and wire post-deploy smoke |
| F-88 | BLOCKED BY EXTERNAL DEPENDENCY | Hosting, HTTPS, secrets, alerts and deploy smoke | environment examples, core/observability.py, scripts/deploy_smoke.py | settings, deployment smoke with trusted and denied origins | Provision separate environments and secrets, verify TLS, send sanitized staging event and wire post-deploy smoke |
| F-90 | BLOCKED BY EXTERNAL DEPENDENCY | Hosting, HTTPS, secrets, alerts and deploy smoke | environment examples, core/observability.py, scripts/deploy_smoke.py | settings, deployment smoke with trusted and denied origins | Provision separate environments and secrets, verify TLS, send sanitized staging event and wire post-deploy smoke |
| F-91 | BLOCKED BY EXTERNAL DEPENDENCY | Hosting, HTTPS, secrets, alerts and deploy smoke | environment examples, core/observability.py, scripts/deploy_smoke.py | settings, deployment smoke with trusted and denied origins | Provision separate environments and secrets, verify TLS, send sanitized staging event and wire post-deploy smoke |
| F-92 | BLOCKED BY EXTERNAL DEPENDENCY | Hosting, HTTPS, secrets, alerts and deploy smoke | environment examples, core/observability.py, scripts/deploy_smoke.py | settings, deployment smoke with trusted and denied origins | Provision separate environments and secrets, verify TLS, send sanitized staging event and wire post-deploy smoke |
| F-93 | BLOCKED BY EXTERNAL DEPENDENCY | Hosting, HTTPS, secrets, alerts and deploy smoke | environment examples, core/observability.py, scripts/deploy_smoke.py | settings, deployment smoke with trusted and denied origins | Provision separate environments and secrets, verify TLS, send sanitized staging event and wire post-deploy smoke |
| F-94 | BLOCKED BY EXTERNAL DEPENDENCY | Daily recovery | docs/guides/DEPLOYMENT_AND_HOSTING.md restore acceptance | Synthetic PostgreSQL restore and permission checks in scripts/restore_smoke.sh | Schedule encrypted backups and record isolated restore results |
| F-06 | MANUAL TASK | GitHub governance | .github/CODEOWNERS, issue templates | GitHub reports protected main with no check contexts in the branch summary | Supply authorized GitHub handles for M1 default and docs, M2 ML, M3 backend, M4 frontend, M5 shared core. Create issues and require reviews and CI |
| F-98 | COMPLETE AND VERIFIED | User guide, operations and decisions | docs/guides/USER_CSV_UPLOAD_GUIDE.md, RUNBOOKS.md, ADR.md, DEPLOYMENT_AND_HOSTING.md | Document review against upload, worker and migration code | Rehearse before launch |
| F-101 | COMPLETE AND VERIFIED | User guide, operations and decisions | docs/guides/USER_CSV_UPLOAD_GUIDE.md, RUNBOOKS.md, ADR.md, DEPLOYMENT_AND_HOSTING.md | Document review against upload, worker and migration code | Rehearse before launch |
| F-102 | COMPLETE AND VERIFIED | User guide, operations and decisions | docs/guides/USER_CSV_UPLOAD_GUIDE.md, RUNBOOKS.md, ADR.md, DEPLOYMENT_AND_HOSTING.md | Document review against upload, worker and migration code | Rehearse before launch |
| F-103 | COMPLETE AND VERIFIED | User guide, operations and decisions | docs/guides/USER_CSV_UPLOAD_GUIDE.md, RUNBOOKS.md, ADR.md, DEPLOYMENT_AND_HOSTING.md | Document review against upload, worker and migration code | Rehearse before launch |
| F-104 | COMPLETE AND VERIFIED | Presentation | docs/demo/index.html | Slide layout, PDF pagination and forecast values | Rehearse on presentation hardware |
| F-105 | COMPLETE AND VERIFIED | Fallback demo | docs/demo/workflow.webm | Chromium playback and simulated sign-in, upload, export and customer inspection | Rehearse on presentation hardware |
| F-106 | COMPLETE AND VERIFIED | Viva preparation | docs/demo/DEMO_AND_VIVA_GUIDE.md | Reviewed leakage, isolation and signed target answers | Rehearse |
| F-107 | MANUAL TASK | Release | CHANGELOG.md, CITATION.cff | No release performed | Confirm license, approvals, CI and tag v1.0.0 |
| F-108 | COMPLETE AND VERIFIED | Win-back scenario | ActionCenterCard simulatedRecoveredSales | M7DatasetAndActionFlows | Scenario assumption only |
| F-109 | PARTIALLY COMPLETE | Scheduled refresh | worker.enqueue_due_retrain_jobs, WorkspaceDatasetsCard | worker_retrain | Supply approved fresh-order source. Current jobs reuse saved upload |
| F-110 | COMPLETE AND VERIFIED | Contact export | ColumnMappingForm, build_action_center, ActionCenterCard, lib/csv.ts | workspace_sharing, M7DatasetAndActionFlows, csv | Verify consent and vendor import before use |
| F-111 | COMPLETE AND VERIFIED | Product summaries | csv_upload_service._summarize_top_products, summary_service | release_analytics, roadmap_sections_3_to_9 | Requires product mapping |
| F-112 | COMPLETE AND VERIFIED | Shared workspace | db/rls.py, dataset_service, workspace members UI | workspace_sharing | Enable hosted Auth hook per docs/guides/SUPABASE_AUTH_SETUP.md |
| M2 / M1 | COMPLETE AND VERIFIED | Offline regeneration | ml/src/rerun_local.py | 15 exports, 5,852 predictions, 48 metric rows | See [measured results](../data/model_evaluation_report.md) and [validation](FINAL_VALIDATION.md) |

## Integration after upstream PRs #69 and #70

The current workflow collects backend/tests and ml/tests. Legacy copies in tests and data-pipeline/tests are outside the configured discovery paths. Python coverage now includes backend/tests, so percentages across this layout change are not directly comparable.

- The integrated Python suite passed 207 cases at 93.24% before a final regression for request correlation. A new failing test reproduced a missing request ID on HTTP 500. After the fix all seven focused API and schema tests passed. Both YAML and JSON describe 24 paths. CI installs PyYAML to prevent a silent skip.
- The integrated web suite passed 136 tests at 70.34% lines. Prettier, lint, the production build, bundle checks and four Playwright flows passed. A new test verifies that shared editors can change settings without seeing owner-only deletion controls.
- Changing the next training window preserves the horizon of published results. Re-saving an unchanged cadence no longer postpones a due job. Display currency changes do not convert values.
- Campaign export tests verify one address per case-insensitive match, blank and malformed address exclusion, plus addressing and spreadsheet safety. File contents cannot establish consent or deliverability.

[GitHub Actions run 50805064057](https://github.com/gajjaryash19/capstone-01/actions/runs/50805064057) passed backend, frontend and Docker jobs for aa50ed8 on PR #71. The Docker job built both images, checked sizes and ran both Trivy scans. It does not exercise a running Compose stack. The integrated local Lighthouse run passed with a landing LCP warning at 4.69 seconds. Hosted Lighthouse passed as well. Supabase Preview was skipped.

## Earlier local evidence and limitations

The initial branch was qa-format-replacement at f0ceb50 with a clean tree. The working branch is roadmap-validation. Integration of upstream PRs #69 and #70 changed the active paths to frontend/web, backend/tests and ml/src.

| Check | Result |
|---|---|
| Python 3.14.6 and PostgreSQL 17 | Fresh Alembic upgrade to 0009. CI uses PostgreSQL 16. No migration changes. |
| Backend and shared core | Prior release report 90.37%. The first 204-test run overlapped edits and reported 89.23%, so it is unsuitable as a clean baseline. Final 207 tests passed at 90.51% including branches. |
| Frontend on Node 24.24.0 | Clean base 118 tests at 65.15% lines. Final checkout 126 tests at 70.45% with four Vitest workers. Unbounded local runs produced intermittent five-second test timeouts. Vitest now caps concurrent workers at four without relaxing timeouts. |
| Code quality | ESLint, TypeScript build, bundle budgets, OpenAPI snapshot (24 paths), contract fuzz tests and secret scan passed. Windows CRLF caused 76 Prettier warnings. LF checkouts of base and final sources passed the configured format check. |
| Browser | Four Playwright tests passed on Chromium including axe with existing contrast exclusion. Login landmark issue fixed. The browser suite intercepts API calls. Separate PostgreSQL tests cover the owner and collaborator workflows. |
| API performance | Local deploy smoke passed. 50 requests at concurrency 10 averaged 51.7 ms with 167.2 ms p95 against a 500 ms budget. This measures the smoke endpoint only. |
| Recovery | Local PostgreSQL 17 custom dump restored into an empty scratch database with one synthetic workspace, revision 0009, 12 RLS-enabled tables and 48 policies. A non-owner test role without BYPASSRLS saw zero foreign fixture rows and one own row. No hosted or model artifact restore was attempted. |
| Lighthouse CI | The base checkout passed aggregate assertions, though individual runs varied. After deferring offscreen animation setup, landing scored 0.73 with 444 ms blocking and login 0.79 with 284 ms. Both miss the 0.80 minimum and 250 ms maximum. Profile React startup, GSAP initialization and cold asset delivery on a stable runner. Gates unchanged. |
| Container checks | Compose YAML and variable wiring checked. Docker and Trivy executables unavailable. Image builds, budgets and CVEs require CI. |

## Release readiness

- [ ] Attach the issue, replace CODEOWNERS placeholders with verified handles and verify branch checks.
- [ ] Confirm the deployment and restore evidence in [the deployment guide](../guides/DEPLOYMENT_AND_HOSTING.md), including API role and artifact access.
- [ ] Resolve outstanding browser performance checks and rerun the complete CI matrix including Docker scans on the release commit.
- [ ] Review signed benchmark exports, model provenance, real-data permissions and retention limits. Keep workbooks, credentials and pickled models out of Git.
- [ ] Rehearse [the demo](../demo/DEMO_AND_VIVA_GUIDE.md) on presentation hardware using disposable accounts. The offline fallback uses synthetic records.
- [ ] Review license and attribution, approve the changelog and obtain explicit authority before tagging, publishing or deploying.
