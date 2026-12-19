# White-Box QA and Bug-Fixing Report

## Phase 1 — Backend Repository Analysis and Pytest Configuration

**Phase date:** 19 December 2026
**Scope:** Python backend and data-pipeline tests only; no frontend files or functionality were tested or modified.

### Repository and backend architecture

- FastAPI application entrypoint: `backend/app/main.py`, with security headers, lifespan setup, exception handlers, and root health metadata.
- API routes: health/system, summary, customers, model evaluation, and CSV upload endpoints under `backend/app/api/routes/`, aggregated by `backend/app/api/router.py`.
- Core: Pydantic settings and PostgreSQL URL validation, Supabase JWT/JWKS authentication, structured logging, and standard error responses.
- Database: SQLAlchemy sessions, ORM models for customers, metrics, model runs, predictions, evaluation metrics, and upload jobs, plus latest-run/latest-snapshot query helpers.
- Services: pipeline import and idempotency, CSV parsing/cleaning/training jobs, customer pagination/detail, summary KPIs, evaluation, RFM segmentation, and actionable insights.
- ML: dynamic RFM feature snapshots, naive baselines, RandomForest regression, measured split metrics, and 90-day revenue predictions.
- Migrations: five Alembic revisions defining the PostgreSQL schema, provenance, upload jobs, per-user isolation, and performance indexes.
- Data pipeline: cleaning, feature engineering, model evaluation, handoff/export generation, and synthetic/pipeline tests under `data-pipeline/`.

### Instructions and CI compliance checklist

The complete `.github/` tree was inspected. There is one workflow, `ci.yml`, plus CODEOWNERS, PR template, and issue templates. No repository-level or applicable directory-level `AGENTS.md` was present. No backend-specific commit-message, branch-name, formatter, linter, coverage-threshold, or push restriction is declared beyond the protected `main` PR workflow implied by repository history.

| Requirement | Actual repository command/configuration |
|---|---|
| CI Python | `actions/setup-python@v6`, Python `3.14` |
| CI services | PostgreSQL 16 service, database `clv_test`, user/password `postgres` |
| CI dependencies | `pip install -r backend/requirements-dev.txt -r data-pipeline/requirements.txt` |
| CI migrations | `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/clv_test python -m alembic upgrade head` |
| CI tests | same `DATABASE_URL`, then `python -m pytest` from repository root |
| Local backend tests | `.venv\Scripts\python.exe -m pytest -q` from repository root |
| Coverage | `pytest.ini` now enables `--cov=backend --cov-branch --cov-report=term-missing` |
| Formatting/linting | No backend command exists in CI; frontend Prettier/ESLint commands are out of scope for this phase |
| PR requirements | PR template requires linked issue, test commands/results, schema/migration impact, tests, docs, and no secrets/raw data/model binaries |
| Ownership | CODEOWNERS assigns `/backend/` to `@REPLACE-M3` and `/data-pipeline/` to `@REPLACE-M2` |

### Baseline and environment findings

- Initial worktree was clean on `qa-format-replacement`, tracking `origin/main`; remote is `https://github.com/gajjaryash19/capstone-01.git`.
- The existing root test inventory contained 27 backend tests across seven modules. The data-pipeline suite contains 20 tests.
- The first full collection was blocked by a missing `PyJWT` package in the selected `.venv`, although it was declared in `backend/requirements.txt`. Installing that declared dependency resolved the collection issue.
- A trial `clv_test` URL using the CI sample credentials failed authentication; this was classified as environment configuration, not an application defect. The final run used the existing local PostgreSQL development configuration. Database-backed fixtures create random temporary schemas and drop them during teardown.
- The final configured discovery count is 47 tests: 27 backend tests plus 20 data-pipeline tests.

### Phase 1 test and coverage results

| Metric | Result |
|---|---:|
| Tests collected | 47 |
| Passed | 47 |
| Failed | 0 |
| Errors | 0 |
| Skipped | 0 |
| Duration | 45.53 seconds |
| Backend statements/lines | 78.66% (1,500 / 1,907) |
| Backend branches | 63.85% (272 / 426) |

The coverage denominator is backend production code only. The largest remaining gaps are operational CLI modules, insight edge paths, exception handlers, and some ML/service branches.

### Pytest infrastructure changes

- Added explicit discovery for `tests` and `data-pipeline/tests`.
- Registered `unit` and `integration` markers for subsequent phase-level filtering.
- Enabled backend line and branch coverage in the existing `pytest.ini` rather than rebuilding the test layout.
- Added pinned `pytest-cov==7.1.0` to `backend/requirements-dev.txt`.
- Ignored `.coverage`, coverage fragments, `coverage.xml`, and `htmlcov/` as generated artifacts.
- No production code, frontend code, database schema, or test behavior was changed.

### Validation and delivery state

- Final command: `.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider` — 47 passed.
- `git diff --check` will be rerun before commit.
- No backend formatter or linter is configured by the repository, so none was invented or run.
- Phase 1 changes are ready for one atomic commit. Push and commit hashes will be recorded below after validation.

### Pending for Phase 2

- Add deeper white-box coverage for the uncovered CLI, ML, insight, exception, and service branches.
- Add focused parameterized/marker usage where it improves readability without duplicating existing contracts.
- Run migration verification and any additional disposable-PostgreSQL checks required by the next phase.
- Do not create the final pull request during Phase 1.

**Project:** Vyora / Capstone frontend  
**Role:** Senior QA Engineer, white-box tester, and bug-fixing specialist  
**Session date:** 18 December 2026  
**Test framework:** Vitest 5.1.2, Testing Library, jsdom, MSW 3.0.10

**Session duration:** The execution environment did not expose a reliable monotonic session timer, so an exact duration is not claimed. All commit timestamps below are the actual system timestamps recorded by Git.

## Previous work before this session

- Established the Vitest configuration and shared jsdom/MSW setup.
- Added the root `npm test` and `npm run test:watch` commands.
- Added the earlier frontend QA report in `docs/testing/vitest-test-report.md`.
- Verified the earlier baseline of 16 test files and 49 passing tests.
- Fixed the CI MSW option compatibility issue through the existing QA branch workflow.

## Work completed in this session

- Inspected the existing branch, remote, merge state, staged changes, and test inventory.
- Completed the pending Git merge without discarding staged project work.
- Added the Vitest V8 coverage provider so coverage reports can run locally and in CI.
- Added white-box tests for:
  - utility class merging;
  - upload-quality normalization and boundary values;
  - reduced-motion storage fallback and precedence;
  - touch/mobile and system motion detection;
  - debounce timing and cancellation;
  - analytics, system, and upload service request construction;
  - route-prefetch network policy and duplicate suppression;
  - feedback, loading, empty, and authentication notice components;
  - API error payloads, missing sessions, plain-text truncation, and timeout behavior.
- Fixed reduced-motion fallback when the new storage key is invalid but the legacy key is valid.
- Fixed API abort handling across Node/jsdom `DOMException` implementations.
- Fixed TypeScript typing in the route-loader test mock.
- Added `frontend/coverage/` to Git and ESLint ignores.
- Added focused white-box coverage for route prefetch orchestration, workspace query prefetch contracts, and Supabase client initialization.
- Covered idle scheduling, data-saver guards, route/path normalization, timeout behavior, query keys/stale time, legacy auth-token migration, singleton reuse, and retry after SDK initialization failure.
- Corrected test mock typings discovered by the production TypeScript build.

## Test results

| Metric             | Before this session |  Final |
| ------------------ | ------------------: | -----: |
| Test files         |                  24 |     26 |
| Tests              |                  79 |     98 |
| Passed             |                  79 |     98 |
| Failed             |                   0 |      0 |
| Statement coverage |              60.77% | 59.71% |
| Branch coverage    |              50.99% | 51.07% |
| Function coverage  |              58.39% | 57.12% |
| Line coverage      |              63.40% | 62.11% |

The final command was:

```powershell
npm test -- --coverage --reporter=dot
```

Final result: **26 test files passed and 98 tests passed in 20.78 seconds**.

The current coverage denominator includes additional application modules discovered by the expanded test graph, so statement/function/line percentages are not directly comparable as a pure numerator increase. Branch coverage increased slightly. The requested 80% overall target remains unmet.

## Additional verification

- `npm run build` ? passed; TypeScript and Vite production build completed successfully.
- `npm run lint` ? passed with no errors.
- Focused regression suites ? passed after each bug fix.
- GitHub pushes ? successful to the `vitest-qa-report` branch.
- `npm run build` ? passed after correcting new test mock typings.
- `npm run lint` ? passed.
- `npm run test:e2e -- --list` ? passed discovery; 3 Playwright tests are available but were not executed against a deployed environment.
- Data pipeline pytest ? passed: 20 tests passed in 9.99 seconds using the project `.venv` (Python 3.14.6).
- Backend pytest ? not runnable because no backend test files are present in this checkout.

## Bugs discovered and fixed

### 1. Invalid reduced-motion preference blocked legacy fallback

**Cause:** The new storage key was selected whenever it was non-empty, even when its value was invalid.  
**Fix:** Check the new and legacy keys in order and return the first valid preference.  
**File:** `frontend/src/experience/a11y/reducedMotionUtils.ts`

### 2. Aborted API requests leaked a raw AbortError

**Cause:** Node fetch and jsdom can provide different `DOMException` constructors, so `instanceof DOMException` was not portable.  
**Fix:** Recognize both DOM exceptions and errors whose name is `AbortError`, then normalize them to `ApiError` status 408 with code `TIMEOUT`.  
**File:** `frontend/src/lib/api-client.ts`

### 3. Test-only route mock failed TypeScript build

**Cause:** The dynamic import mock returned an incomplete module shape and then a DOM element instead of a React element.  
**Fix:** Return typed named/default exports using `React.createElement`.  
**File:** `frontend/src/lib/router/__tests__/prefetch.test.ts`

## Commits created in this session

| Timestamp (IST)     | Commit    | Message                                              | Push      |
| ------------------- | --------- | ---------------------------------------------------- | --------- |
| 2026-12-18 06:22:23 | `45babfe` | `merge: integrate latest main with project updates`  | QA branch |
| 2026-12-18 10:37:36 | `ec85ff5` | `test: cover utility boundaries and motion fallback` | QA branch |
| 2026-12-18 10:38:04 | `41fe3ac` | `test: cover debounce timing behavior`               | QA branch |
| 2026-12-18 10:39:04 | `e68b155` | `test: cover service request contracts`              | QA branch |
| 2026-12-18 10:39:23 | `11b4908` | `chore: ignore generated coverage output`            | QA branch |
| 2026-12-18 10:41:32 | `fed313b` | `test: cover route prefetch policy`                  | QA branch |
| 2026-12-18 11:11:35 | `1e81cd0` | `test: cover feedback state components`              | QA branch |
| 2026-12-18 11:14:52 | `8fc8ca2` | `fix: normalize cross-runtime request aborts`        | QA branch |
| 2026-12-18 11:16:46 | `36ff6d5` | `test: fix route loader mock typing`                 | QA branch |
| 2026-12-18 11:19:09 | `205fbc8` | `docs: record final white-box testing results`       | QA branch |

This report records the final verification state and was pushed successfully.

## Remaining issues

- Overall coverage is below the requested 80% target. The largest remaining gaps are chart-heavy views, navigation flows, route pages, and WorkspaceLookupDialog.
- jsdom reports expected non-failing notices for canvas/WebGL and `window.scrollTo()` behavior.
- Playwright E2E execution and backend pytest remain separate verification layers and were not counted in the Vitest metrics above.
- PR #54 was unmerged and was closed before replacement work began.

## What remains to do

Use this checklist to continue the QA work:

### 1. Finish the GitHub delivery workflow

- Check the current status of PR #54 and its CI checks.
- If PR #54 is closed or stale, create a new PR from `vitest-qa-report` into protected `main`.
- Merge only after frontend and backend required checks pass.
- Confirm that the final merge commit appears on the remote `main` branch.

### 2. Raise meaningful frontend coverage toward 80%

Prioritize the lowest-coverage, highest-risk areas:

- `frontend/src/components/navigation/WorkspaceLookupDialog.tsx`
- route pages such as Login, Signup, Password Reset, and Not Found
- chart components under `frontend/src/features/clv-overview/components/`
- `frontend/src/features/customer-segments/components/SegmentShareChart.tsx`
- `frontend/src/lib/supabase.ts` (now covered; retain regression coverage)
- motion and scene-transition branches

For every new test, cover normal behavior, boundary values, error behavior, and asynchronous cleanup where applicable.

### 3. Complete integration and browser testing

- Run the Playwright suite with `npm run test:e2e`.
- Verify authentication redirects, upload flows, customer browsing, profile actions, responsive controls, and keyboard accessibility in a real browser.
- Investigate and fix any E2E failures instead of weakening assertions.

### 4. Run backend and data-pipeline verification

- Run the backend pytest suite with the required PostgreSQL test database.
- Validate migrations against a disposable database.
- Run data-pipeline tests and verify handoff/model artifacts.
- Record backend and data-pipeline results separately from Vitest results.

### 5. Clean up remaining test-environment warnings

- Decide whether canvas/WebGL and `window.scrollTo()` jsdom notices should be handled with safe test shims.
- Keep the behavior assertions that verify graceful fallback when browser APIs are unavailable.

### 6. Improve CI quality gates

- Add a documented coverage command or threshold if the team wants coverage enforced automatically.
- Keep `@vitest/coverage-v8` synchronized with the installed Vitest version.
- Review the existing repository-wide Prettier failures separately; do not mass-format unrelated files during QA work.

### 7. Keep the Git workflow safe

- Do not commit `MY_WORK_NOTES.md`, `frontend/coverage/`, secrets, or unrelated user changes.
- Stage only files belonging to the current testing or bug-fixing task.
- Push feature-branch commits and use a pull request because `main` is protected.

## Replacement PR formatting investigation — 18 December 2026

- Previous PR: [#54](https://github.com/gajjaryash19/capstone-01/pull/54), unmerged and closed before replacement.
- Failed job: GitHub Actions `frontend-checks`, specifically `npm run format:check`.
- The workflow checks the entire `frontend` directory with Prettier’s existing configuration (`semi: false`, `singleQuote: true`, `trailingComma: all`, `printWidth: 100`).
- Reproduction on the failed branch reported 330 files; reproduction on clean `origin/main` reported 328 files. This proves the failure was repository-wide formatting debt, not only the PR’s changed files.
- Generated `frontend/coverage/` was not excluded from `.prettierignore`, so the replacement adds it as generated output. No formatter rules or CI commands were weakened.
- Created and pushed backup branch `backup/failed-pr-54` before closing PR #54.
- Created replacement branch `qa-format-replacement` from `origin/main` and replayed the valid testing, bug-fix, and configuration changes.
- Applied Prettier to the checked frontend tree. The exact CI formatter now passes: `All matched files use Prettier code style!`.

### Replacement branch verification

- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test` — 26 files and 98 tests passed.
- `npm run build` — passed.
- `npm run check:size` — passed all entry, lazy-isolation, chart, GSAP, and PWA checks.
- Data-pipeline pytest — 20 passed.
- Remaining CI-only/infrastructure checks: PostgreSQL-backed backend job, Playwright browser execution, and Lighthouse CI.

### Replacement PR #56 final verification

- Replacement PR: [#56](https://github.com/gajjaryash19/capstone-01/pull/56), `test: replace QA changes with CI-compliant formatting`.
- The supplied formatting screenshot was stale relative to the completed workflow run. The authoritative run checked out merge commit `e88b51f` for PR #56.
- GitHub Actions `frontend-checks` passed `npm run format:check`, ESLint, all 26 Vitest files/98 tests, the production build, bundle-size checks, all 3 Playwright smoke tests, and Lighthouse CI.
- GitHub Actions `backend-tests` passed migrations and the backend/data-pipeline test job.
- No corrective formatting commit was created because the authoritative CI log and the local exact command both passed; creating an empty or unrelated commit would not be meaningful.
- The replacement PR is ready for review and was not merged.

## Phase 2 — Backend API, Services, Database, Migration, and Security Testing

**Phase date:** 19 December 2026
**Scope:** Backend Python only. No frontend files or functionality were modified.

### Test modules added

- `tests/test_phase2_api_security.py`: public security headers, protected-route authentication matrix, expired/anonymous/malformed/wrong-audience/unknown-key JWTs, route aliases, validation error contracts, upload 422/404 behavior, CORS, and safe configuration normalization.
- `tests/test_phase2_services_database.py`: CSV mapping and delimiter handling, cleaning failures and duplicate accounting, insight aggregation branches, segmentation overwrite/flush behavior, PostgreSQL defaults/constraints/relationships/cascades, workspace query fallback, and migrated schema contracts.

### Database and migration results

- Docker was unavailable on the host, so the repository compose service could not be started.
- Created a separate local PostgreSQL database named `vyora_phase2_test`; no application or production database was used for Phase 2.
- Applied `alembic upgrade head` successfully.
- Verified `customers.status` is nullable with no server default.
- Verified `evaluation_metrics.is_baseline` is non-nullable with a false default.
- Verified all six expected tables exist: `customers`, `customer_metrics`, `model_runs`, `predictions`, `evaluation_metrics`, and `upload_jobs`.
- Verified destructive `alembic downgrade base` and subsequent `upgrade head` on the disposable database; final revision is `0005_performance_indexes (head)`.
- PostgreSQL tests verified default values, composite uniqueness, foreign-key enforcement, ORM relationships, and cascading child deletion.

### Security and API results

- All protected analytics, customer, evaluation, and upload routes reject missing or non-Bearer credentials with the standardized 401 contract and `WWW-Authenticate: Bearer`.
- Expired, anonymous, malformed, wrong-audience, and unknown-key JWTs are rejected without exposing token or database details.
- System responses include the configured security headers and do not expose secrets.
- Query/body validation returns the standardized 422 error shape; route aliases return the same response contract.
- Upload job ownership and nonexistent-job behavior remain protected by existing implementation and regression coverage.
- No genuine backend security or application defect was reproduced in Phase 2, so no production-code bug fix was necessary.

### Results and coverage

| Metric | Phase 1 | Phase 2 |
|---|---:|---:|
| Tests | 47 | 69 |
| Passed | 47 | 69 |
| Failed/errors | 0 | 0 |
| Backend statement/line coverage | 78.66% | 79.23% |
| Backend branch coverage | 63.85% | 65.73% |

Final command: `.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider` with explicit `TEST_DATABASE_URL` pointing to `vyora_phase2_test`; result **69 passed in 57.51 seconds**.

### CI validation and delivery

- `pip check` remains clean.
- Alembic migration commands passed against the disposable database.
- `git diff --check` and repository-required backend validation will run before each commit.
- No backend formatter or linter is defined by CI; no unverified formatter was introduced.
- Phase 2 changes are ready for atomic commits and push. No pull request will be created in this phase.

### Remaining Phase 3 work

- Cover the remaining operational CLI modules and deeper importer/ML branches.
- Add further exception-handler and database session lifecycle tests where useful.
- Continue testing only against explicitly disposable PostgreSQL targets.

## Phase 3 — RFM, CLV, Machine Learning, and Data-Pipeline Testing

**Phase date:** 19 December 2026
**Scope:** Python backend and Python data pipeline only; no frontend functionality was modified.

### Analytics coverage added

- Added [tests/test_phase3_ml.py](./tests/test_phase3_ml.py) for signed backend RFM snapshots, invoice-level frequency, recency boundaries, future-data leakage, 90-day target windows, short-history run-rate fallback, feature ordering/types, reproducibility, and evaluation-input validation.
- Added [data-pipeline/tests/test_phase3_analytics.py](./data-pipeline/tests/test_phase3_analytics.py) for signed revenue, cancellation semantics, target observation guards, candidate model training, single-class purchase handling, prediction shape, and offline metric validation.
- Existing pipeline tests continue to cover cleaning, duplicate policy, temporal feature isolation, signed targets, handoff schemas, and baseline behavior.

### Findings and fixes

- Preserved signed net revenue through backend and offline feature generation; returns remain reductions and valid negative forecasts are not clipped.
- Fixed `signed_line_revenue` to support scalar calls as well as pandas Series calls without changing its vectorized behavior.
- Fixed backend and offline evaluation helpers to reject empty, mismatched, or non-finite actual/predicted vectors instead of silently emitting invalid NaN metrics.
- No data leakage was reproduced: feature snapshots use rows strictly before cutoff and targets use only the following 90-day window.
- CSV/importer atomicity and dry-run behavior remain covered by the Phase 2 contract tests; no production database was used.

### Results and delivery

- Full suite: **83 passed, 0 failed, 0 errors, 0 skipped** in 63.26 seconds against disposable PostgreSQL database `vyora_phase2_test`.
- Backend coverage: **79.35% statements/lines (1,518/1,913)** and **66.28% branches (285/430)**; terminal combined report rounds to 77% because the configured source is backend-only while data-pipeline tests also execute.
- `pip check` passed and `git diff --check` passed. CI has no backend formatter/linter or coverage threshold beyond the documented pytest command.
- Phase 3 commit: `7ad0f84` (`test: cover phase 3 clv and pipeline analytics`). Push verification is pending the final documentation commit.

### Remaining Phase 4 work

- Expand operational CLI subprocess coverage, deeper importer failure branches, and additional ML out-of-time branches where useful.
- Continue using explicit disposable PostgreSQL targets and preserve signed financial semantics.
- No pull request was created in Phase 3.
