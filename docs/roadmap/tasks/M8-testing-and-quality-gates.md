# M8 — Testing and Quality Gates

**Size:** M (1–3 days; run alongside every milestone)  
**Prerequisites:** Ongoing alongside M0–M10  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Testing matrix
| Type | Tool (suggested) | What it covers | Gate |
|---|---|---|---|
| Backend unit + API | `pytest` (exists) | routes, services, validation, signed money | CI required |
| Auth and isolation | `pytest` | no token, bad token, user A vs B | CI required |
| Migration | `alembic` up/down on empty DB | schema safe | CI required |
| Pipeline / ML | `pytest` (exists, extend) | no leakage, seeds, windows | CI required |
| Contract fuzz | `schemathesis`-style on OpenAPI | crashes and wrong shapes | CI |
| Frontend unit/component | Vitest + Testing Library | formatters, hooks, forms, states | CI required |
| End-to-end | Playwright | sign up → upload → results → delete | CI on `main` |
| Accessibility | `axe` | main pages | CI |
| Performance | Lighthouse CI + bundle budget (exist) | speed, size | CI |
| Load | `k6` or `Locust` | summary, customers, upload | before release |
| Security | dependency + secret scan, headers check | known issues | CI |
| Docker smoke | `compose up` + health check | images run | CI on `main` |
| Manual UAT | checklist + 3–5 real users | usability | before release |

## Tasks
- [x] **F-71 (P0)** Add Vitest + Testing Library + API mocking for frontend. *(Configured in `frontend/vitest.config.ts`, `frontend/src/test/msw/`, and `frontend/src/**/__tests__/`: 26 test files / 97 tests.)*
- [ ] **F-72 (P0)** Add Playwright end-to-end: sign up, upload sample CSV, see results, open a customer, delete dataset. *(Playwright suite exists in `frontend/e2e/app-flows.spec.ts`; delete-dataset flow still depends on `F-17`.)*
- [ ] **F-73 (P0)** Backend tests for auth, workspace separation, upload limits, validation checks. *(47 backend pytest tests cover auth/isolation/CSV upload/contracts; `M3` validation report tests remain.)*
- [ ] **F-74 (P0)** ML tests: no future data in features, fixed seed gives same metrics, backtest windows never overlap. *(20 data-pipeline pytest tests verify leakage, non-overlapping rolling cutoffs, and gains; deterministic fixed-seed repeatability test pending.)*
- [ ] **F-75 (P1)** Coverage report in CI with a minimum threshold (suggested: 80% backend, 70% frontend).
- [ ] **F-76 (P1)** API contract fuzz test against the OpenAPI file.
- [ ] **F-77 (P1)** Accessibility check in CI (`axe`) on main pages.
- [ ] **F-78 (P1)** Migration test: `upgrade` then `downgrade` on an empty database.
- [ ] **F-79 (P2)** Load test on summary, customers, and upload endpoints.
- [ ] **F-80 (P1)** Dependency and secret scanning in CI.
