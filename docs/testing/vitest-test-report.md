# Frontend Vitest Test Execution Report

**Project:** Vyora / Capstone frontend  
**Test role:** Frontend QA and automated test execution  
**Execution date:** 17 December 2026  
**Runner:** Vitest 5.1.2 with Vite, React Testing Library, jsdom, and MSW

## Executive result

| Measure | Result |
| --- | ---: |
| Test files executed | 16 |
| Tests executed | 49 |
| Passed | 49 |
| Failed | 0 |
| Pass rate | 100% |
| Process exit code | 0 |
| Reported duration | 12.44 seconds |

The complete configured Vitest suite passed successfully.

## Scope tested

### API and service behavior

- Authorization headers and Supabase session tokens.
- Public requests that bypass authentication.
- Caller-provided authorization headers.
- Concurrent token refresh deduplication after `401` responses.
- Structured FastAPI error conversion.
- Network failures converted to application API errors.
- MSW-backed API request and response behavior.

### Authentication, routing, and state isolation

- Protected-route redirects for unauthenticated users.
- Preservation of the original route during login redirects.
- Rendering of protected content for authenticated users.
- TanStack Query cache clearing during sign-out and account switching.
- Profile account metadata and account-management workflows.

### UI components and interaction behavior

- DotGrid WebGL/canvas fallback and cleanup behavior.
- Vyora logo and theme-dependent visual states.
- Scene transition curtain and loader behavior.
- Sidebar active states, markers, and accessibility labels.
- Rotating text timers and imperative controls.
- Dropdown surface styling.
- Keyboard interaction for theme and motion controls.
- Mobile accessibility labels and controls.
- Onboarding persistence, reopening, and glossary keyboard focus.

### Data upload and customer workflows

- Upload history loading and CSV preview behavior.
- Sample CSV onboarding flow.
- Invalid file-extension rejection.
- Failed upload error presentation.
- Customer directory pagination and filter forwarding.
- Formula-injection-safe CSV export.
- Customer profile currency and rule-based scoring labels.
- Evaluation limitations messaging for short-history data.

### Utilities and configuration

- Currency, date, number, percentage, and compact-axis formatting.
- Null and invalid-value handling.
- CSV quoting and formula-trigger sanitization.
- Supabase/API environment validation.
- Runtime environment overrides and production API warnings.

## Test infrastructure

- `jsdom` provides the browser-like test environment.
- React Testing Library validates rendered behavior from the user perspective.
- `@testing-library/jest-dom` provides semantic DOM assertions.
- MSW isolates network calls and supplies deterministic API handlers.
- The shared setup performs cleanup and resets MSW handlers between tests.
- Unhandled MSW requests are configured to fail tests, preventing accidental network gaps.

## Command used

From the repository root:

```powershell
npm test
```

Equivalent frontend command:

```powershell
cd frontend
npm test -- --reporter=verbose
```

## Observations

The suite emitted jsdom notices that `HTMLCanvasElement.getContext()` is not implemented without the optional `@napi-rs/canvas` package. These notices are expected for the canvas/WebGL fallback tests and did not cause failures. The tests explicitly verify graceful behavior when WebGL2 is unavailable.

This report covers the configured frontend unit and component suite. Playwright end-to-end tests and backend pytest tests are separate verification layers.

## Tester contribution summary

This execution demonstrates coverage of the project’s critical frontend risk areas: authentication, authorization, API error handling, data upload, customer data safety, accessibility, responsive controls, visual interaction state, configuration validation, and security-sensitive CSV export behavior. The suite completed with a 100% pass rate and provides a repeatable regression command for CI and local development.
