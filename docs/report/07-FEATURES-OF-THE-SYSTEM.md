# 7. Features of the System

## 7.1 Guest Visitor Features

- **Narrative homepage (`/`):** Explains the business problem of silent customer churn, signed net-revenue accounting, and fixed-horizon forecasting using five progressive storytelling sections and an interactive WebGL2 dot-matrix field (with graceful fallback when WebGL2 or motion is disabled).
- **Interactive sample cohort workbench:** Lets visitors explore how RFM cohorts and forecasts behave before creating an account.
- **Legal & transparency pages:** Public Privacy Policy (`/privacy`), Terms of Service (`/terms`), and clean 404 error recovery (`/*`).
- **Authentication entry points:** Email/password sign-up, sign-in, Google OAuth, forgot password, and password reset flows (`/login`, `/signup`, `/forgot-password`, `/reset-password`).

## 7.2 Workspace Owner Features

- **Overview Analytics (`/app`):** Signed historical net revenue, total/mean expected 90-day spend, snapshot account count, repeat purchase rate, cohort value share, top forecasts chart, model evaluation summary, drift indicator, and dismissible 3-step onboarding guide.
- **Customer Intelligence Directory (`/app/customers`):** Full-text search (`q`), segment/churn-risk/country filters, multi-column sorting, responsive table/card views, quick-inspect drawer, pagination (up to 100/page), and formula-safe CSV export (page or full dataset).
- **Customer Profile Detail (`/app/customers/:customerId`):** Observed RFM metrics (`frequency`, `recencyDays`, `monetaryValue`, `historicalRevenue`, `pActive`), 90-day forecast with prediction intervals (when available from dynamic runs), top feature drivers, insufficient-history flag, and links to known limitations.
- **Model Evaluation (`/app/evaluation`):** Validation/test split tables, bar chart comparing `RandomForestRegressor` vs `baseline_prev90`, `baseline_rate`, and `baseline_zero`, diagnostics (Gains/Lift, Spearman rank, bootstrap CIs, calibration, classifier check), provenance hashes, saved model run history, and limitations disclosure.
- **90-Day Revenue Predictions (`/app/predictions`):** Ranked customer forecast comparison chart, sortable forecast table, and formula-sanitized CSV export.
- **RFM Segments (`/app/segments`):** Cohort population vs signed historical revenue share chart across 6 deterministic rule-based segments (`Champions`, `Loyal`, `Promising`, `At Risk`, `Needs Attention`, `Dormant`) with direct drill-down into filtered customer lists.
- **Insights & Action Center (`/app/insights`):** Plain-language prioritized outreach queues (`Best going quiet`, `Likely to buy soon`, `Sleeping customers`) with per-queue CSV export and email-tool export support.
- **CSV Upload & Training (`/app/upload`):** Drag-and-drop `.csv`/`.tsv` uploader (up to 20 MB / 250,000 rows), built-in sample CSV button, auto-detected mapping with remembered presets, 5-row date/amount check previews, European comma-decimal toggle, mixed-currency warning, 6-stage live job tracker, cancel & retry controls, validation report, and upload history table.
- **Profile & Settings (`/app/profile`, `/app/settings` redirect):** Account details, password reset/update, display name edit, Dark/Light/System theme selector, Motion preference (`Match OS`, `Reduced`, `Full`), onboarding guide toggle, dataset rename/currency/horizon/auto-retrain schedule (`manual`/`weekly`/`monthly`), Activity Log (audit trail), team member invite/removal (`viewer`/`editor`), individual dataset deletion, and full workspace deletion.

## 7.3 Shared Collaborator Features (Editor & Viewer)

- **Shared Viewer:** Read-only access to the owner's shared workspace datasets across Overview, Customers, Evaluation, Predictions, Segments, Insights, and CSV customer exports, plus the read-only `system` demo dataset.
- **Shared Editor:** Everything a Shared Viewer can do, plus updating editable dataset metadata (`name`, `currency`, `horizonDays`, `retrainSchedule`) via `PATCH /api/v1/datasets/{dataset_id}`. Cannot invite/remove members, upload/cancel/retry CSV jobs, view audit logs, or delete datasets/workspaces.

## 7.4 Platform-Wide Features

- **Strict data-integrity UI:** Missing optional columns render explicit unavailable states (`—`, `Not scored`, `Point estimate`) rather than invented figures. Unpopulated databases show clean structured empty states (`docs/screens/14-empty-dashboard.png`).
- **Dataset switcher:** Top-header switcher lets users move instantaneously between their own uploads, shared workspaces, and the read-only UCI Online Retail II demo dataset.
- **Quick workspace lookup:** Keyboard-accessible search dialog (`Lookup /`) for rapid navigation.
- **Accessibility & responsiveness:** Skip-to-content link, route announcer, ARIA-labeled controls, focus restoration on dialogs, responsive breakpoints (`375 px` mobile to `1440 px+` desktop), and Playwright + Axe automated checks.
- **Performance discipline:** Code-split routes, lazy-loaded WebGL2 dot-grid (`5.64 kB` gzip), Recharts (`123.22 kB` gzip), and GSAP/Lenis (`50.95 kB` gzip), keeping initial entry JS at `45.16 kB` gzip (well under the `82.32 kB` budget).
- **Observability:** `X-Request-ID` propagation across middleware, structured logs, and JSON error payloads; opt-in Sentry integration (`send_default_pii=False`).

## 7.5 Security Features

### 7.5.1 Authentication & Authorization

- Supabase Auth handles passwords, email verification, password reset links, and Google OAuth; Vyora never stores raw user passwords.
- FastAPI verifies every protected endpoint via `get_current_user()` supporting asymmetric `ES256`/`RS256` JWKS keys (with clock-skew tolerance and key caching) plus optional `HS256` fallback.
- Shared workspace access (`workspace_members`) requires a **top-level verified claim** (`email_verified: true` and `is_anonymous != true`) inside the signed JWT — never `user_metadata.email_verified`.
- Defense-in-depth multi-tenant isolation combines SQLAlchemy `owner_id` scoping with PostgreSQL Row-Level Security policies on all 12 tenant tables (see section 11.4).

### 7.5.2 Input Validation & Abuse Controls

- Pydantic v2 strictly validates request payloads, lengths, currencies (`^[A-Za-z]{3}$`), horizons (`30`–`365`), roles (`viewer`/`editor`), and sort/filter enums.
- CSV uploads enforce file size/row ceilings, date/decimal validation, and sliding-window rate limits (`UPLOAD_RATE_LIMIT_MAX_REQUESTS`, `PREVIEW_RATE_LIMIT_MAX_REQUESTS`, `UPLOAD_MAX_CONCURRENT_JOBS`).
- CSV downloads neutralize Excel/Sheets formula injection via `sanitize_csv_cell()` (prefixing leading `=`, `+`, `-`, `@`, tab, or CR characters).
- CORS rejects wildcard `*`, plain `http://`, and `localhost` origins in production unless `ALLOW_LOCAL_CORS=true` is explicitly set for local Docker smoke tests.

### 7.5.3 Data Protection & HTTP Security

- Response middleware adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- Remote Supabase PostgreSQL connections enforce TLS (`sslmode=require`).
- Model artifacts are hashed with SHA-256 and stored outside the web root under per-owner directories (`data/model_artifacts/{owner_id}/`).
- Self-service deletion endpoints allow users to permanently remove individual datasets (`DELETE /datasets/{id}`) or erase their entire workspace (`DELETE /workspace`).
- `/docs`, `/redoc`, and `/openapi.json` are automatically disabled when `ENVIRONMENT=production`.

### 7.5.4 Secrets Handling

- `.env`, `.env.*` (except `*.example`), raw datasets, and `.joblib` artifacts are excluded in `.gitignore`.
- Frontend startup validation (`frontend/web/src/config/env.ts`) blocks accidental use of Supabase `service_role` or `sb_secret_*` keys in client bundles.
- CI executes `scripts/check_secrets.py` on every push/PR to catch private keys, AWS keys, GitHub PATs, and Supabase secret keys.

### 7.5.5 AI/ML Component Safety

- **No LLM / prompt-injection surface:** Vyora trains deterministic tabular `scikit-learn` models; no external LLM APIs or user prompts are executed.
- **Unclipped signed targets & input hygiene:** Negative returns and outliers are explicitly audited rather than silently coerced, and rows without customer IDs are dropped.
- **No cross-tenant model pooling:** Each uploaded CSV trains an isolated per-owner model inside the owner's workspace; customer transactions are never pooled across users.
- **Training PII guidance:** Upload UI warns users to avoid payment card numbers, passwords, or unnecessary personal details (anonymized customer IDs are sufficient).

### 7.5.6 Known Security Gaps

In accordance with transparent capstone engineering, the following limitations remain:

1. **Process-local preview rate limiter:** Upload concurrency and burst window limits are enforced atomically in PostgreSQL (`pg_advisory_xact_lock` in `backend/app/core/rate_limit.py`). Only CSV preview throttling and the secondary analyze check use the in-memory `SlidingWindowRateLimiter`, so preview burst allowance scales per worker until backed by Redis or PostgreSQL.
2. **Stored raw CSV payload in `upload_jobs.csv_text`:** Retaining the uploaded CSV text enables one-click Retry and scheduled retrains, but increases PostgreSQL storage footprint and keeps raw uploaded lines at rest until the job/workspace is deleted (recommended future encryption-at-rest / object-storage TTL policy).
3. **Verified-email hook dependency:** Standard Supabase email/password JWTs omit top-level `email_verified` until the operator installs the `custom_access_token_hook` SQL function (`docs/guides/SUPABASE_AUTH_SETUP.md`). It fails closed safely, meaning email/password team sharing is inactive without that hook.
4. **No MFA enforcement or IP allowlisting:** Multi-factor authentication depends on external Supabase Auth project settings rather than application-enforced policy.
5. **`pickle`/`joblib` trust boundary:** `.joblib` model binaries are written only by the trusted worker and hashed with SHA-256, never accepted as user uploads; however, loading artifacts from untrusted disk storage would carry standard Python deserialization risks.
6. **CSP headers on Docker Nginx vs hosting proxy:** Static security headers vary across hosting targets and should be verified on the live HTTPS edge domain before ingesting sensitive merchant records.

---

**Navigation:** [← Previous: 6. Modules of the System](06-MODULES-OF-THE-SYSTEM.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 8. Users of the System →](08-USERS-OF-THE-SYSTEM.md)
