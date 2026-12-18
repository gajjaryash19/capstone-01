# White-Box QA and Bug-Fixing Report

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
