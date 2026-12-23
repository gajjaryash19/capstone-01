# 5. Feasibility Study

## 5.1 Technical Feasibility

All required technologies—React 19, TypeScript, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL 16, scikit-learn, and Supabase Auth—are mature, open-source (or generously free-tier managed), and well supported across Linux, macOS, and Windows.

Key technical validations already demonstrated in this repository:

- **Offline ML scale:** Cleaning and modeling the 1,067,371-row UCI Online Retail II workbook completes comfortably on a standard CPU workstation without GPU hardware.
- **Live CSV training latency:** User uploads (capped at 20 MB / 250,000 rows) execute asynchronously via `backend/app/worker.py` (`SELECT ... FOR UPDATE SKIP LOCKED`), keeping API responses fast under concurrent requests.
- **Cross-business generalization:** `ml/src/validate_second_dataset.py` validates `clv_core/` against a synthetic EUR multi-country B2B dataset (120 buyers, 2,043 rows, signed returns), achieving `RandomForestRegressor` test MAE `97.42 EUR` vs `baseline_prev90` `136.83 EUR` and Spearman rank `0.9414` (see `docs/data/second_dataset_validation.md`).
- **Tenant isolation:** PostgreSQL Row-Level Security across all 12 tenant tables is verified directly in automated integration tests (`backend/tests/test_auth_and_isolation.py`, `backend/tests/test_workspace_sharing.py`).

**Verdict:** Technically feasible and already validated end to end.

## 5.2 Economic Feasibility

Vyora is designed to minimize licensing and infrastructure cost:

| Component | Development Cost | Small-Scale Hosting Estimate |
|---|---|---|
| Languages, frameworks, ML & testing tools | Free (open-source: Python, Node.js, React, FastAPI, PostgreSQL, scikit-learn, Playwright, Vitest) | Free |
| Source control & CI | Free (GitHub Actions for standard repos) | Free within allowance |
| Database & Auth | Local PostgreSQL 16 / Docker Compose (free) | Supabase free tier (development/demo) or low-cost paid tier for backups |
| Web hosting | Local Vite / Nginx container (free) | Vercel / Netlify / Cloudflare Pages free tier |
| API + worker containers | Local Docker Compose (free) | Low-tier managed container hosting (e.g. Render / Fly.io / Railway) |

There are **zero paid proprietary ML APIs, per-token LLM costs, or commercial database licenses**. Economic risk is low and scales predictably with upload volume and database storage.

**Verdict:** Economically feasible for both academic demonstration and SMB pilot usage.

## 5.3 Operational Feasibility

- **Store owners / analysts:** Require no coding or ML expertise. The Upload CSV screen provides auto-detected column mapping, remembered presets on repeat monthly uploads, a 5-row Date Check and Amount Check preview, a built-in sample CSV, plain-language action queues (`Best going quiet`, `Likely to buy soon`, `Sleeping`), and glossary tooltips (`GlossaryTerm`).
- **Administrators / operators:** Benefit from Docker Compose one-command startup, automated Alembic migrations (`0001`–`0009`), structured `X-Request-ID` logging, health endpoints (`/health?detailed=true`), recovery runbooks (`docs/guides/RUNBOOKS.md`), and the `verify_supabase` diagnostic CLI.
- **Data quality safeguards:** Pre-flight checks warn users about mixed currencies, swapped day/month dates, European comma decimals, and excessive dropped rows before committing training compute.

**Verdict:** Operationally feasible with low training overhead.

## 5.4 Schedule Feasibility

The repository's commit history and migration sequence reflect an incremental phase-by-phase build. Exact calendar dates should be aligned with the institution's semester calendar (`[To be provided]` if required by the guide).

| Phase | Core Activities | Key Artifacts Produced |
|---|---|---|
| **Phase 1 — Data Policy & Offline Pipeline** | Profile UCI Online Retail II workbook, define signed net-revenue rules, build cleaning/features/modeling scripts, establish baselines | `ml/src/`, `ml/data/exports/`, `docs/data/data_policy.md`, `data_quality_report.md` |
| **Phase 2 — Backend API & Schema v1/v2** | FastAPI app, SQLAlchemy models, Alembic migrations `0001`–`0006`, importer CLI, pagination, error contract | `backend/app/api/`, `backend/app/db/`, `backend/migrations/` |
| **Phase 3 — Unified Core & Auth / RLS** | Extract `clv_core/`, integrate Supabase Auth (JWKS), enforce PostgreSQL RLS (`0007`), audit logs, mapping presets | `clv_core/`, `backend/app/core/auth.py`, `backend/app/db/rls.py` |
| **Phase 4 — Worker, ML Upgrades & Sharing** | External worker (`0008`), model artifacts, drift/diagnostics, cancel/retry, scheduled retrains, verified-email sharing (`0009`) | `backend/app/worker.py`, `drift_service.py`, `model_artifact_service.py` |
| **Phase 5 — Web Frontend & UX Polish** | React 19 landing experience, auth stage, workspace pages, charts, dataset switcher, accessibility, light/dark themes, legal pages | `frontend/web/src/` |
| **Phase 6 — Hardening, CI & Capstone Packaging** | Security/secret/OpenAPI scanners, bundle/Lighthouse budgets, Playwright E2E, Dockerfiles, repo standardization, 14 capstone docs + PNG diagrams/screens | `.github/workflows/ci.yml`, `scripts/`, `docs/report/01–14`, `docs/diagrams/`, `docs/screens/` |

**Verdict:** Schedule feasible; all implementation phases are complete in the repository, pending final guide details and merging to `main`.

## 5.5 Legal and Ethical Feasibility

- **Dataset licensing:** The UCI Online Retail II dataset (Chen, 2012, DOI `10.24432/C5CG6D`) is licensed under **CC BY 4.0** and properly attributed in `CITATION.cff`, `ml/data/README.md`, and `docs/data/`.
- **Personal data & privacy:** The public UCI dataset contains anonymized numeric customer IDs and country labels—no names, emails, or addresses. For user-uploaded CSVs, the policy forbids committing customer data to Git, exposes `/app/profile` self-service dataset and full workspace deletion (`DELETE /api/v1/datasets/{id}`, `DELETE /api/v1/workspace`), provides legal pages (`/privacy`, `/terms`), and disables Sentry default PII (`send_default_pii=False`).
- **Algorithmic transparency & responsible use:** Forecasts are explicitly labeled as a **90-day signed net-revenue proxy**, not lifetime profit, churn probability truth, or causal proof. Rule-based RFM segments and heuristic churn scores are clearly distinguished from the trained `RandomForestRegressor` model. Automated credit, pricing, or eligibility decisions are explicitly listed as unintended uses (`docs/data/model_card.md`).
- **CSV export safety:** Formula-injection sanitization (`sanitize_csv_cell`) prefixes cells starting with `=`, `+`, `-`, `@`, tab, or CR to protect spreadsheet users.

**Verdict:** Legally and ethically sound for academic and SMB advisory analytics, provided production operators enforce HTTPS, backups, and DPA terms before ingesting personal customer emails/names.

## 5.6 Risks and Mitigation

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Data leakage or misleading ML metrics** | Medium | High | Strict `< cutoff` feature engineering, temporal `train → val → test` splits, naive/linear/probabilistic baselines, and automated leakage tests in `ml/tests/` |
| **Cross-tenant data exposure (IDOR)** | Low–Medium | High | Composite `(owner_id, dataset_id, customer_id)` PKs/FKs, mandatory `get_current_user`, PostgreSQL RLS policies, and cross-tenant isolation tests |
| **Mixed-currency or malformed CSV uploads** | High | Medium | Pre-flight `POST /api/v1/uploads/preview` with 5-row date/amount check, comma decimal toggle, mixed-currency warning, and 20 MB / 250k row limits |
| **Large CSV training blocking API requests** | Medium | Medium | PostgreSQL-backed `worker.py` with `FOR UPDATE SKIP LOCKED`, concurrent-job limits, sliding-window rate limits, cancel/retry endpoints, and heartbeats |
| **Model staleness or seasonal bias** | Medium | Medium | Explicit single-window seasonality disclaimer, drift summary per run (`drift_service.py`), artifact hashes, and weekly/monthly retrain schedules |
| **Forgotten secrets or raw data committed** | Low | High | Strict `.gitignore`, `.env.example` templates, and CI secret scanning via `scripts/check_secrets.py` |
| **Single-source historical UCI bias** | Known | Medium | Clearly labeled demo baseline + secondary synthetic EU B2B validation (`ml/src/validate_second_dataset.py`) + user CSV training on own store history |

## 5.7 Overall Conclusion

Vyora is **technically, economically, operationally, schedule-, and legally feasible**. The core risks (data leakage, tenant isolation, malformed uploads, and misleading ML reporting) are mitigated through concrete engineering controls documented in sections 6, 7, 9, and 11 and verified by automated tests in section 14.3.

---

**Navigation:** [← Previous: 4. Tools and Technology](04-TOOLS-AND-TECHNOLOGY.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 6. Modules of the System →](06-MODULES-OF-THE-SYSTEM.md)
