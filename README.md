# Valora — Customer Lifetime Value Intelligence Platform

> **Repository:** `capstone-01` | **Focus:** Historical customer intelligence, retention diagnostics, out-of-time model evaluation, and 90-day signed net-revenue forecasts backed by PostgreSQL + FastAPI.

---

## 1. Overview & Narrative Architecture

Valora unifies a narrative editorial homepage (`/`) with a dark-first analytical workspace (`/app`) built around transparent, real-data Customer Lifetime Value analysis:

- **Homepage (`/`):** Preloader curtain veil, interactive 3D customer value sculpture hero, and five progressive storytelling acts explaining *why customer value matters*, *what lifetime value reveals*, *how businesses understand customer behavior*, *how analytics supports decisions*, and *how Valora delivers these capabilities*.
- **Analytics Workspace (`/app`):** Collapsible navigation shell hosting live Overview Analytics (`/app`), Customer Intelligence (`/app/customers`), Customer Profile Detail (`/app/customers/:id`), Model Evaluation (`/app/evaluation`), 90-Day Revenue Predictions (`/app/predictions`), Source Segments (`/app/segments`), Insights (`/app/insights`), and Settings (`/app/settings`).
- **Authentication (`/login`, `/signup`, `/forgot-password`, `/reset-password`):** Supabase Auth with email/password and Google OAuth, enforcing protected route gates on `/app/*`.

---

## 2. Technology Stack

### Frontend
- **Core:** React 19, TypeScript, Vite 8, React Router 7
- **State & Queries:** TanStack React Query 5
- **Styling & UI:** Tailwind CSS 4, semantic Dark & Light theme tokens, Radix UI primitives, Lucide React
- **Motion:** GSAP 3 + ScrollTrigger, Lenis smooth scroll (desktop non-touch only), Motion (`motion/react`)
- **Charts:** Recharts 3
- **Auth:** `@supabase/supabase-js`

### Backend
- **Framework:** FastAPI + Uvicorn (Python 3.11+)
- **Database:** SQLAlchemy 2 + Alembic (`DATABASE_URL` targeting PostgreSQL; SQLite supported in tests)
- **Testing:** Pytest, HTTPX / FastAPI `TestClient`

---

## 3. Installation & Environment Configuration

### Prerequisites
- Node.js v20+ and npm v10+
- Python 3.11+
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
- `VITE_DATA_MODE` — `api` (default; real backend endpoints cleanly showing empty states when unpopulated) or `demo`
- `VITE_SUPABASE_URL` — Supabase Project URL (`https://<project-ref>.supabase.co`)
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Public Supabase publishable (`anon`) key only; secret keys are blocked at startup validation

---

## 4. Verification Commands

```powershell
# Frontend checks
npm --prefix frontend run format:check
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend run check:size

# Backend & data-pipeline tests
.venv\Scripts\pytest.exe -v
```

---

## 5. Strict Data Integrity Guarantees

- Monetary metrics report signed net revenue in `GBP`, preserving cancellations and returns.
- Missing optional columns (`churnRisk`, `pActive`, `segment`) render explicit null indicators (`—` / `Not scored`) rather than invented numbers.
- Modules without connected backend outputs (`/app/insights`, or `/app/segments` when `segmentHealth` is empty) render structured empty states instead of placeholder records.
