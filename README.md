# Vyora — Customer Revenue Forecasting & Analytics

> **Repository:** `capstone-01` | **Focus:** Historical customer analytics, rule-based RFM segmentation and churn indicators, model evaluation, and signed 90-day net-revenue forecasts in GBP (a revenue proxy, not profit or lifetime customer value).

---

## 1. Overview & Narrative Architecture

Vyora unifies a narrative editorial homepage (`/`) with a dark-first analytical workspace (`/app`) built around transparent customer analytics and a fixed-horizon revenue forecast:

- **Homepage (`/`):** Preloader curtain veil, interactive WebGL2 dot-matrix field and kinetic typographic hero, and five progressive storytelling acts explaining *why customer behavior matters*, *how future spend can be estimated*, *how businesses understand customer behavior*, *how analytics supports decisions*, and *how Vyora delivers these capabilities*.
- **Analytics Workspace (`/app`):** Collapsible navigation shell hosting Overview Analytics (`/app`), Customer Intelligence (`/app/customers`), Customer Profile Detail (`/app/customers/:id`), Model Evaluation (`/app/evaluation`), 90-Day Revenue Predictions (`/app/predictions`), Source Segments (`/app/segments`), Insights (`/app/insights`), CSV Upload & Training (`/app/upload`), and Profile & Preferences (`/app/profile`, with `/app/settings` redirecting cleanly).
- **Authentication (`/login`, `/signup`, `/forgot-password`, `/reset-password`):** Supabase Auth with email/password and Google OAuth, enforcing protected route gates on `/app/*`.

---

## 2. Repository Structure

```text
capstone-01/
├── backend/
│   ├── app/
│   │   ├── api/routes/          # Thin FastAPI route handlers (health, system, summary, customers, evaluation, uploads)
│   │   ├── cli/                 # Operational CLIs (import_pipeline, score_segments, seed, verify_supabase)
│   │   ├── core/                # Pydantic settings, structured logging, exception handlers
│   │   ├── db/                  # SQLAlchemy engine/session, ORM models, shared query helpers
│   │   ├── ml/                  # Dynamic RFM snapshot builder & RandomForest revenue trainer
│   │   ├── schemas/             # Pydantic request/response contracts
│   │   └── services/            # Domain services (summary, evaluation, customer, csv_upload, importer, segmentation, insights)
│   ├── migrations/              # Alembic schema migrations
│   └── requirements.txt
├── frontend/
│   ├── public/                  # Static fonts and favicon
│   └── src/
│       ├── app/                 # Providers, router, layouts (AppLayout, AuthLayout), and thin route pages
│       ├── components/          # Shared brand, feedback, navigation, and UI primitives
│       ├── config/              # Runtime env validation and constants
│       ├── context/             # ThemeProvider and AuthProvider contexts
│       ├── features/            # Feature modules (auth, clv-overview, customer-segments, customers, data-upload, insights, landing, model-evaluation, predictions)
│       ├── hooks/               # Reusable hooks (useTheme, useChartTheme, useDebounce)
│       ├── lib/                 # API client, formatters, Supabase loader, GSAP/Lenis motion engine, route prefetcher
│       ├── services/            # Typed API and Auth service clients
│       └── styles/              # Tailwind CSS v4 theme tokens, typography, globals, and motion presets
├── data-pipeline/               # Offline UCI Online Retail II cleaning, feature engineering, modeling & JSON exports
├── docs/                        # API, architecture, data policy, performance, and testing documentation
├── scripts/                     # Bundle size budget verification script
└── tests/                       # Pytest backend contract, CSV upload, segmentation, and settings tests
```

---

## 3. Technology Stack

### Frontend
- **Core:** React 19, TypeScript, Vite 8, React Router 7
- **State & Queries:** TanStack React Query 5
- **Styling & UI:** Tailwind CSS 4, semantic Dark & Light theme tokens, Radix UI primitives, Lucide React
- **Motion:** GSAP 3 + ScrollTrigger, Lenis smooth scroll (desktop non-touch only), Motion (`motion/react`)
- **Charts:** Recharts 3
- **Auth:** `@supabase/supabase-js`

### Backend & Pipeline
- **Framework:** FastAPI + Uvicorn (Python 3.11+ supported; CI & Docker pin 3.14)
- **Database:** SQLAlchemy 2 + Alembic (`DATABASE_URL` targeting PostgreSQL)
- **ML & Data:** pandas, NumPy, scikit-learn (`RandomForestRegressor`)
- **Testing:** Pytest, HTTPX / FastAPI `TestClient`

---

## 4. Installation & Environment Configuration

### Prerequisites
- Node.js v20+ and npm v10+ (CI & Docker pin Node 24)
- Python 3.11 or newer (CI & Docker pin Python 3.14)
- PostgreSQL instance (or local database referenced by `DATABASE_URL`)

### Backend Setup

```powershell
# Create & activate virtual environment
python -m venv .venv
.venv\Scripts\Activate.ps1

# Install Python dependencies
pip install -r backend\requirements.txt

# Configure root environment (never commit real secrets)
Copy-Item .env.example .env

# Run database migrations and start API
python -m alembic upgrade head
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Backend environment variables (`.env` at repo root):
- `DATABASE_URL` — Required PostgreSQL connection string (`postgresql://...`)
- `CORS_ORIGINS` — Comma-separated allowed frontend origins (e.g. `http://localhost:5173,http://127.0.0.1:4173`)

### Frontend Setup

```powershell
cd frontend
npm install

# Configure frontend environment
Copy-Item .env.example .env
npm run dev
```

Frontend environment variables (`frontend/.env`):
- `VITE_API_BASE_URL` — FastAPI base URL (defaults to `http://localhost:8000`)
- `VITE_SUPABASE_URL` — Supabase Project URL (`https://<project-ref>.supabase.co`)
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Public Supabase publishable (`anon`) key only; secret keys are blocked at startup validation

---

## 5. Verification Commands

```powershell
# Frontend checks
npm --prefix frontend run format:check
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix frontend run check:size

# Backend & data-pipeline tests
.venv\Scripts\pytest.exe -v
```

See [docs/setup.md](docs/setup.md), [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md), and [docs/testing/README.md](docs/testing/README.md) for detailed Docker, setup, operational, and testing guidance.

---

## 6. Strict Data Integrity Guarantees

- Monetary metrics report signed net revenue in the configured currency (default `GBP`), preserving cancellations and returns.
- The 90-day forecast is a revenue proxy, not profit or customer lifetime value. Success means a reproducible, leakage-free evaluation with honest baseline comparisons, not beating every baseline on every split.
- Churn indicators and RFM segments are rule-based where available; they are not trained AI classifications. Missing values remain explicitly unavailable.
- Missing optional columns (`churnRisk`, `pActive`, `segment`) render explicit null indicators (`—` / `Not scored`) rather than invented numbers.
- Modules when backend cohort outputs or classifications are unavailable (`/app/insights` when unpopulated, or `/app/segments` when `segmentHealth` is empty) render structured empty states instead of placeholder records.
