# 12. GUI Design (Mock Screens)

## 12.1 Design Approach

Instead of static low-detail wireframes, this section documents **real screenshots** captured from the built `frontend/web/` React 19 application running at `1440×900` against an isolated local PostgreSQL schema seeded with the committed UCI Online Retail II baseline exports (`5,852` accounts). Empty-state and 404 captures reflect unseeded live states.

Core interface principles:

- **Dark-first precision workspace with full light-mode parity:** Semantic CSS custom properties (`frontend/web/src/styles/theme.css`) let users switch between Dark, Light, and System themes from the header or Profile & Settings.
- **Explicit data honesty:** Rule-based badges clearly distinguish heuristic segments/risk from trained `RandomForestRegressor` forecasts, and unavailable optional fields display `—` or `Not scored` instead of fake numbers.
- **Designed non-happy states:** Dedicated empty states (`14-empty-dashboard.png`), error banners, confirmation dialogs for destructive deletes, and a 404 recovery screen (`15-not-found-404.png`).
- **Accessible & responsive:** High-contrast controls, keyboard navigation, skip-to-content link, reduced-motion mode, and responsive reflow across mobile (`375 px`), tablet (`768 px`), laptop (`1366 px`), and desktop (`1440 px`).

## 12.2 Screen Map

| Section | Screen | Route | Users |
|---|---|---|---|
| 12.3 | Homepage / Landing | `/` | Guest, All |
| 12.4 | Sign In | `/login` | Guest |
| 12.5 | Create Account (Sign Up) | `/signup` | Guest |
| 12.6 | Forgot Password | `/forgot-password` | Guest |
| 12.7 | Overview Analytics Dashboard | `/app` | Owner, Editor, Viewer |
| 12.8 | Customer Intelligence Directory | `/app/customers` | Owner, Editor, Viewer |
| 12.9 | Customer Profile Detail | `/app/customers/:id` | Owner, Editor, Viewer |
| 12.10 | Model Evaluation | `/app/evaluation` | Owner, Editor, Viewer |
| 12.11 | 90-Day Revenue Predictions | `/app/predictions` | Owner, Editor, Viewer |
| 12.12 | RFM Customer Segments | `/app/segments` | Owner, Editor, Viewer |
| 12.13 | Insights & Action Center | `/app/insights` | Owner, Editor, Viewer |
| 12.14 | CSV Upload & Training | `/app/upload` | Owner |
| 12.15 | Profile & Settings | `/app/profile` | Owner (Editor/Viewer view own profile) |
| 12.16 | Empty Workspace State | `/app` *(empty DB)* | New Authenticated User |
| 12.17 | 404 Not Found Recovery | `/*` | All |

## 12.3 Homepage / Landing

![Landing Page](../screens/01-landing.png)

**Purpose:** Introduce Vyora's forecasting approach, signed net-revenue guarantee, and live sample cohort workbench before sign-in.

**Key elements:** Scroll-aware floating top bar (theme toggle, `Menu` drawer with pill-styled `Profile & Settings` / `Create Account`, and an eased `Open Workspace` / `Try Vyora` pill that appears once the hero scrolls past so only one primary CTA is visible at a time), static hero lockup (`Forecast / next 90-day revenue.`) with a single optical accent `<DisplayPeriod />` over the lazy-loaded reactive WebGL2 dot-matrix field, nested magnetic CTA parallax, subtle `.vyora-stage-grain::after` texture, WAAPI FLIP buyer comparison ledger (`LandingProblemSection`), varied `DepthBand` pacing (`folio` / `gallery` / `recede`), clickable sample cohort workbench plinth with specular edge highlights, depth-parallax WAAPI `SceneTransitionCurtain`, and a 4-band monograph closing footer (`LandingFooter`) with a brushed vertical-gradient `VYORA` wordmark and feathered hover sheen. *(Note: `01-landing.png` reflects the earlier capture before the 2026-12-26 visual pass.)*

## 12.4 Sign In

![Login Screen](../screens/02-login.png)

**Purpose:** Authenticate returning users via email/password or Google OAuth through Supabase Auth.

**States & validation:** Inline email/password validation, password visibility toggle, *"Supabase Setup Required"* banner when public keys are missing (without crashing), and automatic destination restoration back to protected `/app/*` routes.

**Related flow:** Supabase Auth `/auth/v1/token` (see section 10.3.1).

## 12.5 Create Account (Sign Up)

![Sign Up Screen](../screens/03-signup.png)

**Purpose:** Register a new workspace owner account with full name, work email, password confirmation (min 8 chars), and Terms/Privacy consent checkbox.

**States & validation:** Mismatched password feedback, email verification confirmation card upon submit, and Google OAuth alternative.

## 12.6 Forgot Password

![Forgot Password Screen](../screens/04-forgot-password.png)

**Purpose:** Trigger a password-recovery email via Supabase Auth pointing back to `/reset-password`.

## 12.7 Overview Analytics Dashboard

![Overview Analytics Dashboard](../screens/05-overview-dashboard.png)

**Purpose:** Deliver the primary executive snapshot of the active dataset (`UCI Online Retail Demo`, `GBP`).

**Main elements:** Collapsible numbered sidebar (`01 Overview`–`07 Upload CSV`), header dataset switcher, quick lookup dialog, dismissible 3-step onboarding card, hero KPIs (screenshot reflects earlier `m2-rf-v1` seed; current `m2-rf-v2` exports report `£3,080,486.53` expected 90-day spend and `£16,414,559.09` signed historical net revenue across `5,852` accounts), and Cohort Value Share preview.

**Related endpoints:** `GET /api/v1/summary`, `GET /api/v1/datasets`.

## 12.8 Customer Intelligence Directory

![Customers Directory](../screens/06-customers-directory.png)

**Purpose:** Search, filter, sort, inspect, and export individual customer accounts.

**Main elements:** Snapshot KPI strip, search bar, Segment and Risk Level dropdown filters, sortable table (`Customer`, `Segment`, `Expected 90d`, `Hist. Net`, `Orders`, `AOV`, `Last Order`, `Risk (Rule)`), quick-inspect drawer, and formula-safe `Export Page` / `Export All (CSV)` buttons.

**Related endpoints:** `GET /api/v1/customers`, `GET /api/v1/datasets/{dataset_id}/export/customers.csv`.

## 12.9 Customer Profile Detail

![Customer Profile Detail](../screens/07-customer-profile.png)

**Purpose:** Examine one account's full observed history, rule-based risk score, forecast rationale, and model provenance (shown here for real UCI customer `18102`).

**Main elements:** 4 KPI cards, plain-language forecast summary, explicit `Point estimate` badge when confidence bounds are unavailable on historical imports, value-profile bar chart, and model metadata card (`m2-rf-v1`, cutoff `Dec 10, 2011`, `Predicted Orders: Not scored`, `Confidence Low/High: —`).

**Related endpoint:** `GET /api/v1/customers/{customer_id}`.

## 12.10 Model Evaluation

![Model Evaluation](../screens/08-model-evaluation.png)

**Purpose:** Present honest out-of-time model error benchmarks against simple baselines, run history provenance, and scope limitations.

**Main elements:** Active model card (`RandomForestRegressor`; screenshot reflects earlier `m2-rf-v1` seed, while current `m2-rf-v2` exports report test MAE `386.99 GBP`), policy status (`approved`), percentage-delta badges (explicitly highlighting where `baseline_rate` wins RMSE!), grouped MAE/RMSE bar chart, and Saved Model Run History.

**Related endpoints:** `GET /api/v1/model/evaluation`, `GET /api/v1/model/runs`.

## 12.11 90-Day Revenue Predictions

![Predictions Screen](../screens/09-predictions.png)

**Purpose:** Rank customer 90-day signed net-revenue forecasts alongside observed historical totals and export outreach spreadsheets.

**Related endpoint:** `GET /api/v1/customers?sort=predictedClv&dir=desc`.

## 12.12 RFM Customer Segments

![Segments Screen](../screens/10-segments.png)

**Purpose:** Compare buyer population share against signed historical revenue share across the 6 deterministic RFM tiers (`Champions`, `Loyal`, `Promising`, `At Risk`, `Needs Attention`, `Dormant`) with direct drill-down into `/app/customers`.

**Related endpoint:** `GET /api/v1/summary`.

## 12.13 Insights & Action Center

![Insights & Action Center](../screens/11-insights-actions.png)

**Purpose:** Turn raw forecasts and recency/risk rules into plain-language prioritized outreach queues: `Best customers going quiet`, `Likely to buy soon`, and `Sleeping customers`, each with CSV and email-tool export buttons.

**Related endpoint:** `GET /api/v1/actions`.

## 12.14 CSV Upload & Training

![CSV Upload Screen](../screens/12-upload-csv.png)

**Purpose:** Guide store owners through a 3-step self-service pipeline: `(01) Select / Sample CSV`, `(02) Map & Validate Columns` (including 5-row date/amount check and remembered presets), and `(03) Train & Explore` (6-stage tracker with cancel/retry controls).

**Safety notice:** Prominently reminds users that uploaded data stays isolated inside their workspace and advises omitting payment card numbers or unnecessary personal details.

**Related endpoints:** `POST /api/v1/uploads/preview`, `POST /api/v1/uploads/analyze`, `GET /api/v1/uploads/{job_id}`.

## 12.15 Profile & Settings

![Profile & Settings Screen](../screens/13-profile-settings.png)

**Purpose:** Consolidate account identity, password management, theme selector (`Dark` / `Light` / `System`), motion preference (`Match OS` / `Reduced` / `Full`), onboarding toggle, dataset management (rename, currency, horizon, auto-retrain schedule, deletion), Activity Log, team invitations, and workspace deletion.

## 12.16 Empty State (Unseeded Database)

![Empty Dashboard State](../screens/14-empty-dashboard.png)

**Purpose:** Demonstrate graceful non-happy behavior when a newly deployed database has zero imported datasets or predictions. Rather than displaying broken charts or fabricated demo rows, Vyora shows clear guidance with **Try Sample CSV**, **Upload Your Own CSV**, and **Retry check** actions.

## 12.17 404 Not Found Recovery

![404 Not Found Screen](../screens/15-not-found-404.png)

**Purpose:** Recover cleanly from invalid URLs while preserving brand styling and providing one-click links back to `/app` or `/`.

---

**Navigation:** [← Previous: 11. Database Design](11-DATABASE-DESIGN.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 13. MIS Reports Design →](13-MIS-REPORTS-DESIGN.md)
