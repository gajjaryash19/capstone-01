# 14. Conclusion and Future Scope

## 14.1 Summary

**Vyora** (`capstone-01`) delivers a complete, multi-tenant customer revenue forecasting and analytics platform that pairs an offline research pipeline (`ml/`) benchmarked on the public UCI Online Retail II dataset with a live, self-service web workspace (`frontend/web/` + `backend/`). Both workflows execute the exact same cleaning, RFM snapshot, modeling, and rule-based segmentation rules through the shared `clv_core/` package, backed exclusively by PostgreSQL 16+ with Row-Level Security and Supabase Auth.

Across the project, Vyora emphasizes **measurement honesty over marketing claims**: signed cancellations and returns are preserved without clipping, chronological splits eliminate future leakage, `RandomForestRegressor` is benchmarked openly against naive, linear, and probabilistic baselines (showing explicitly where simpler baselines win specific metrics), optional missing values remain `null`, and unpopulated databases render clean empty states rather than fabricated records.

## 14.2 Objectives Achieved

Mapping directly back to the numbered objectives defined in section 2.2:

| Objective | Status | Evidence in Final System |
|---|:---:|---|
| **O1 — Signed Net-Revenue Integrity** | Achieved | `NUMERIC(12–14, 2)` columns, signed cleaning in `clv_core/cleaning.py`, cancellation invoices retained with non-positive amounts, no clipping in UI/API |
| **O2 — Leakage-Free 90-Day Forecasting** | Achieved | Chronological train/validation/test cutoffs (`2010-09-01`–`2011-09-09`), strict `< cutoff` features, baselines (`prev90`, `rate`, `zero`, `LinearRidgeBaseline`, `BGNBD_GammaGamma`) |
| **O3 — Unified Analytics Core** | Achieved | Root `clv_core/` shared by `ml/src/` and `backend/app/`; equivalence asserted by `backend/tests/test_clv_core_and_schema_v2.py` |
| **O4 — Self-Service CSV Ingestion & Worker** | Achieved | `/app/upload` + `POST /api/v1/uploads/preview` & `analyze`, remembered presets, 5-row date/amount check, 6-stage `worker.py` (`SKIP LOCKED`), cancel/retry |
| **O5 — Multi-Tenant Security & Sharing** | Achieved | Supabase JWKS JWT verification, composite PK/FKs, PostgreSQL RLS on all 12 tables (`0007`–`0009`), verified-email `viewer`/`editor` collaboration |
| **O6 — Diagnostics, Exports & Action Queues** | Achieved | Provenance hashes (`seed`, `data_hash`, `.joblib` SHA-256), Gains/Lift, bootstrap, drift, formula-safe CSV export, `/app/insights` outreach queues |
| **O7 — Accessible Production Web Client** | Achieved | React 19 SPA, dark/light themes, reduced-motion mode, depth-parallax WAAPI scene transitions, empty/404 states, ESLint + `147` Vitest tests + `6/6` Playwright E2E + `45.16 kB` gzip entry JS (`82.32 kB` budget) |
| **O8 — Reproducible Setup & Capstone Docs** | Achieved | Docker Compose, Alembic `0001`–`0009`, `.env.example` templates, CI pipeline, `docs/api/openapi.yaml`, 14 numbered docs, 8 PNG diagrams, 15 PNG screenshots |

## 14.3 Testing and Quality Assurance

### 14.3.1 Testing Approach

Vyora uses a layered verification pyramid spanning:

1. **Unit & domain tests:** Shared `clv_core/` cleaning/feature/segmentation equivalence, leakage & cutoff boundary tests, CSV sanitization, TTL caching, and settings validation.
2. **PostgreSQL integration & security tests:** Isolated temporary schemas verifying Alembic migrations (`0001`–`0009`), composite tenant scoping, Row-Level Security enforcement, verified-email workspace sharing, JWKS authentication, and background worker cancel/retry/retrain flows.
3. **API contract & static checks:** OpenAPI snapshot sync (`scripts/check_openapi.py`), fuzzing against OpenAPI schemas (`test_openapi_contract_fuzz.py`), and secret scanning (`scripts/check_secrets.py`).
4. **Frontend unit, component & build checks:** ESLint, Prettier, TypeScript `tsc -b`, Vitest + Testing Library + MSW, and bundle-size / lazy-isolation / preload guards (`scripts/check_bundle_size.mjs`).
5. **E2E, accessibility & performance tooling:** Playwright smoke flows, `@axe-core/playwright`, Lighthouse CI (`.lighthouserc.json`), Docker builds with image-size budgets, and Trivy vulnerability scanning in `.github/workflows/ci.yml`.

### 14.3.2 Backend & ML Test Results (Verified 2026-12-20)

| Check | Command | Measured Result |
|---|---|---|
| Full backend + ML pytest suite with coverage gate | `set -a && source .env && set +a && export TEST_DATABASE_URL="$DATABASE_URL" && .venv/bin/python -m pytest --cov=backend --cov=clv_core --cov-report=term-missing --cov-fail-under=75` | **138 passed** (`47.23 s`), **90.69% combined coverage** (`backend` + `clv_core`, threshold `75%`) |
| Secret scanner | `.venv/bin/python scripts/check_secrets.py` | **Passed** (`0` findings) |
| OpenAPI JSON sync | `.venv/bin/python scripts/check_openapi.py` | **Passed** (`24` paths matched live FastAPI schema) |

### 14.3.3 Model Evaluation Summary

On the held-out UCI Online Retail II test split (`2011-09-09`, `n = 5,253`, GBP, committed `m2-rf-v2` exports), `GradientBoostingRegressor` achieved the lowest overall **MAE (`381.44 GBP`)**, followed by `RandomForestRegressor` (`386.99 GBP`), `baseline_prev90` (`404.94 GBP`), `baseline_rate` (`414.07 GBP`), and `baseline_zero` (`517.95 GBP`). `baseline_rate` achieved the lowest **RMSE (`1,885.14 GBP` vs RF `1,960.91 GBP` and GBR `1,944.71 GBP`)**. See [model_evaluation_report.md](../data/model_evaluation_report.md) for full validation, rolling-origin, and Gains/Lift results, and [second_dataset_validation.md](../data/second_dataset_validation.md) for synthetic B2B and real H&M 54K / AVS 52K benchmarks.

### 14.3.4 Frontend Verification Results (Verified 2026-12-26)

| Check | Command | Measured Result |
|---|---|---|
| ESLint | `npm --prefix frontend/web run lint` | **Passed** (`0` errors) |
| Prettier formatting | `npm --prefix frontend/web run format:check` | Pre-existing CRLF/style warnings across `frontend/web` on Windows *(not reformatted repo-wide)* |
| Vitest unit & component suite | `npm --prefix frontend/web test` | **33/33 test files, 147/147 tests passed** (`45.34 s` pre-FLIP; `3/3` targeted files, `15/15` tests re-run post-FLIP) |
| Playwright E2E suite | `npm --prefix frontend/web run test:e2e` | **6/6 passed** (`40.9 s`) |
| Production build (`tsc -b && vite build`) | `npm --prefix frontend/web run build` | **Passed** (`1.75 s`) |
| Bundle-size & lazy-isolation budget | `npm --prefix frontend/web run check:size` | **Passed** — Entry JS `45.16 kB` gzip (`82.32 kB` limit), DotGrid `5.64 kB` (`25 kB`), Recharts `123.22 kB` (`150 kB`), GSAP/Lenis `50.95 kB` (`75 kB`), PWA icon `23.48 kB` (`35 kB`) |

### 14.3.5 Running Tests

Full setup and test commands are documented in [`README.md`](../../README.md) and [`docs/testing/README.md`](../testing/README.md). CI runs automatically on pushes and pull requests to `main` via `.github/workflows/ci.yml`.

### 14.3.6 Coverage & CI Gates

| Gate | Configured Threshold (`.github/workflows/ci.yml`) | Latest Measured Local Result |
|---|---|---|
| Backend + `clv_core` branch coverage (`pytest-cov`) | `>= 80%` | See section 14.3.2 *(latest full DB-backed CI run enforces `>= 80%`)* |
| Frontend line coverage (Vitest V8) | `>= 70%` | `147/147` unit tests & `6/6` E2E passed *(coverage flag runs in CI)* |
| Backend Docker image size | `<= 1.5 GiB` | Checked in CI |
| Frontend Docker image size | `<= 200 MiB` | Checked in CI |
| Container CVEs (Trivy) | `0` unfixed-excluded `CRITICAL` vulnerabilities | Checked in CI |

## 14.4 Limitations

1. **Single-retailer & seasonal test window:** The UCI test split (`Sep–Dec 2011`, committed `m2-rf-v2` exports) captures a seasonal retail peak from one UK wholesaler and does not prove generalization to all industries.
2. **Revenue proxy, not profit:** Without unit cost, margin, discount, or marketing spend data, forecasts represent signed gross-margin-blind net revenue.
3. **Cold-start exclusion:** Customers without at least one qualifying non-cancellation order before the cutoff cannot be forecast.
4. **No multi-currency FX conversion:** Mixed-currency CSVs trigger warnings rather than automatic FX conversion.
5. **Rule-based RFM & churn scores:** Segments and `p_active` / `churn_risk` are deterministic heuristics rather than calibrated supervised churn classifiers.
6. **Process-local preview limiter & raw CSV retention:** Upload concurrency/window limits are enforced in PostgreSQL (`pg_advisory_xact_lock`), while CSV preview throttling and the secondary analyze check remain in-memory per process. See section 7.5.6 for the complete list of known security and scaling gaps.
7. **Missing institutional certificate / metadata:** `docs/Certificate.pdf` and student/institution fields in section 3 must be supplied externally after guide review.

## 14.5 Future Scope

1. **Distributed rate limiting & object storage:** Replace process-local rate limiting with Redis or PostgreSQL, and move `upload_jobs.csv_text` payloads to encrypted object storage with configurable retention TTLs.
2. **Automated FX harmonization & connector sync:** Add opt-in Shopify/WooCommerce/Stripe ingestion and dated FX lookup tables for multi-currency merchants.
3. **Probabilistic / hurdle production models:** Graduate the offline `TwoStepBuySpend`, `GradientBoostingRegressor`, or calibrated `BGNBD_GammaGamma` candidates if rolling-origin evaluations demonstrate consistent wins across both MAE and RMSE.
4. **Profit & cost-aware LTV:** Support optional margin/COGS columns to move from revenue proxy forecasting toward contribution-margin CLV.
5. **Supervised churn & uplift modeling:** Train calibrated churn probabilities and causal retention uplift models when campaign outcome logs are available.
6. **Dedicated observability & multi-region backups:** Add Prometheus/OpenTelemetry metrics dashboards, automated monthly restore drills, and CSP header hardening per hosting proxy.

## 14.6 Key Learnings

- **Temporal discipline matters more than model complexity:** Enforcing strict `< cutoff` feature windows and testing against `baseline_prev90`, `baseline_rate`, and `baseline_zero` immediately exposed outliers and seasonality effects that random splits would have hidden.
- **Sharing `clv_core/` prevents silent drift:** Centralizing cleaning, features, and scoring eliminated subtle discrepancies between offline pandas scripts and live FastAPI CSV ingestion.
- **Database-layer security reinforces application auth:** PostgreSQL Row-Level Security combined with composite keys provides reliable defense-in-depth against multi-tenant bugs.
- **Documentation stays trustworthy only when derived from code:** Generating OpenAPI specs directly from FastAPI, diagrams from actual ORM models/routes, and screenshots from the built UI ensured the capstone report matches the working repository.

---

**Navigation:** [← Previous: 13. MIS Reports Design](13-MIS-REPORTS-DESIGN.md) · [Report Index](README.md) · [Docs Home](../README.md)
