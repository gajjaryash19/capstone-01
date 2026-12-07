# Valora — Customer Lifetime Value Intelligence Platform

> **Academic Capstone Project**  
> **Repository:** `capstone-01` | **Version:** 1.0.0 (Evaluation Release)  
> **Focus:** Historical customer analytics and an offline, 90-day signed net-revenue forecast from UCI Online Retail II.

---

## 1. Project Overview & Objectives

**Valora** is a customer analytics capstone built around historical retail transactions. Its M2 pipeline prepares customer metrics and evaluates a forecast of signed net revenue over the next 90 days. This forecast is a revenue proxy, not total lifetime profit, churn probability, or proof that a marketing action will work.

1. Prepare and audit the UCI Online Retail II workbook.
2. Calculate customer-level recency, frequency, and monetary metrics.
3. Compare a Random Forest regression model with historical-spend baselines using time-ordered 90-day windows.
4. Expose customer and model results through the planned backend and dashboard, while clearly labeling estimates and limitations.

---

## 2. System Architecture & Data Flow

Valora separates the offline model pipeline, a read-only analytics API, and a client that can run in demo or API mode.

```mermaid
flowchart TD
    subgraph Data Sources & Training Pipeline ["Data Layer & Offline Calibration"]
        UCI["UCI Online Retail II Dataset\n(1,067,371 transaction lines)"]
        ETL["Data Ingestion & Cleaning\n(Pandas / NumPy)"]
        Model["Time-ordered evaluation\n(Random Forest + baselines)"]
        UCI --> ETL --> Model
    end

    subgraph Backend Services ["Backend Service (FastAPI)"]
        API["FastAPI Application\n(Uvicorn / Python 3.14)"]
        Health["/health & /api/v1/system"]
        CORS["CORS Middleware\n(Multi-origin support)"]
        API --> Health
        API --> CORS
    end

    subgraph Client Application ["Valora Client Application (React 19 + TypeScript)"]
        Preloader["Cinematic Reveal Preloader\n(GSAP 3 Timeline)"]
        Marketing["Marketing Landing Experience\n(Lenis Smooth Scroll + Bento Showcase)"]
        Auth["Supabase Authentication\n(With Evaluation Mode Fallback)"]
        Workspace["Valora Analytics Workspace\n(/app, /app/customers, /app/segments,\n/app/predictions, /app/insights)"]
        Engine["Deterministic Intelligence Engine\n(Cohort Analytics & Mathematical Projections)"]
        
        Preloader --> Marketing
        Marketing --> Auth
        Auth --> Workspace
        Workspace --> Engine
    end

    Model -->|"Versioned batch artifacts + importer"| API
    API -->|"Read-only analytics REST API"| Workspace
```

---

## 3. Feature Implementation Matrix

| Module / Capability | Implementation Status | Technical Details |
|---|---|---|
| **Marketing Landing Experience** | **Complete** | GSAP 3 preloader reveal, Lenis smooth scrolling, Bento product showcase, theme switching, route prefetching. |
| **Authentication & Session Gate** | **Complete** | Supabase Auth with dynamic ESM loading, local demo session bypass, protected workspace routing. |
| **Workspace Overview Dashboard** | **Demo + API summary/evaluation** | `VITE_DATA_MODE=api` displays backend snapshot KPIs and measured model-evaluation metrics; trajectories, recommendations, and unsupported analytics remain unavailable. |
| **Customer Directory & Profile** | **Demo + API directory/detail** | API mode supports paginated search, source-provided filters, imported profile fields, latest RFM metrics, and 90-day forecasts. Missing fields remain unavailable; unsupported histories and insights are not fabricated. |
| **Customer Segmentation** | **Demo only** | Segment charts and drilldowns are generated from illustrative local data; there is no live segment analytics endpoint. |
| **CLV & Predictive Intelligence** | **Demo UI + offline M2 pipeline** | API-mode monetary forecasts are signed GBP net revenue over a 90-day horizon, not lifetime value or profit. The offline pipeline evaluates Random Forest regression against historical-spend baselines; its cleaning policy still needs team approval. |
| **Actionable Insights & Prescriptions** | **Demo only** | Current recommendations and intervention estimates are illustrative local data; there is no live insights endpoint. |
| **Backend System Endpoints** | **Implemented** | FastAPI service with health/system endpoints, CORS middleware, structured logging, and safe error handling. |
| **Backend Analytics Endpoints** | **Implemented** | Read-only summary, customer list/detail, and model evaluation routes; no segment, prediction-list, or insight action endpoints. |
| **Database & Persistence** | **Implemented** | SQLAlchemy models and Alembic migrations; `DATABASE_URL` is required and configured for PostgreSQL. |
| **Offline Data & Training Pipeline** | **Implemented on M2 branch; policy pending approval** | `data-pipeline/` audits and cleans both workbook sheets, creates leakage-safe snapshots, evaluates the model, and exports CSV/JSON artifacts. See `docs/data/data_quality_report.md`, `docs/data/data_dictionary.csv`, and `docs/data/model_evaluation_report.md`. |

> **Note on Evaluation Environment:**  
> `VITE_DATA_MODE` defaults to `demo`, which uses deterministic illustrative sample data. Set it to `api` to connect the overview, customer directory, customer profile, and model evaluation views to the configured backend. Predictions, segmentation, and insights remain demo-only in either mode and are identified as such in the workspace. API mode requires a running backend with imported data and PostgreSQL configured.

---

## 4. Method: 90-Day Revenue Forecast

The M2 pipeline estimates signed net revenue during the 90 days after a cutoff for customers with a prior purchase. It uses only information strictly before each cutoff. A customer with no attributed revenue in a fully observed future window remains a valid zero-target example. This fixed-horizon measure is not lifetime value or profit.

```mermaid
graph LR
    A["Raw Transaction Logs\n(InvoiceDate, CustomerID, UnitPrice, Quantity)"] --> B["RFM Summary Matrix\n(x: Frequency, t_x: Recency, T: Customer Age)"]
    B --> C["Historical-spend baselines"]
    B --> D["Random Forest regressor"]
    C & D --> E["Later-period evaluation\n(MAE, RMSE, bias, segment errors)"]
    E --> F["Versioned batch forecasts"]
```

### Prediction and evaluation

- **Target:** customer-attributed signed net revenue during `[cutoff, cutoff + 90 days)`.
- **Features:** recency, tenure, purchase frequency, past sales and returns, average order value, and recent revenue/order counts.
- **Baselines:** prior-90-day revenue and historical daily revenue scaled to 90 days.
- **Model:** scikit-learn `RandomForestRegressor`, assessed on chronological validation and final test windows.
- **Metrics:** MAE, RMSE, prediction bias, zero-spend share, and errors by recency/frequency group.
- **Units and limits:** GBP. Negative values are preserved. The evaluation covers one retailer and a single final test window; it does not establish generalization or campaign impact.

Cleaning and identity rules remain proposals pending M1/M3 approval. Do not present the generated metrics as officially accepted until the policy and integration contract are approved.

---

## 5. Technology Stack

### Frontend
* **Core:** React 19, TypeScript, Vite 8, React Router 7
* **Styling & Design System:** Tailwind CSS 4, CSS custom properties, Dark/Light semantic design tokens
* **Motion & Polish:** GSAP 3, GSAP ScrollTrigger, Lenis smooth scrolling, Motion (Framer Motion 14)
* **Data Visualization:** Recharts 3, Lucide Icons
* **Forms & Validation:** React Hook Form, Zod
* **Authentication:** Supabase Client (dynamically imported)

### Backend
* **Framework:** FastAPI (Python 3.11+)
* **ASGI Server:** Uvicorn
* **Database:** SQLAlchemy and Alembic; PostgreSQL configured through `DATABASE_URL`
* **Configuration:** Pydantic Settings
* **Logging:** Structured standard library logging with request tracing
* **Testing:** Pytest, HTTPX, FastAPI TestClient

---

## 6. Getting Started & Setup

### Prerequisites
* **Node.js:** v20.x or v22.x+ (Tested on v24.21.0)
* **npm:** v10.x+
* **Python:** v3.11+ (Tested on Python 3.14.0)

### 1. Frontend Setup & Execution
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Keep VITE_DATA_MODE=demo for sample data, or set VITE_DATA_MODE=api
# and configure VITE_API_BASE_URL to use the live backend.

# Start development server
npm run dev
```
The application will launch at `http://localhost:5173`.

### 2. Backend Setup & Execution
```bash
# From repository root, create virtual environment (if not already present)
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\Activate.ps1
# Unix/macOS:
source .venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt

# Apply database schema
python -m alembic upgrade head

# Start backend development server
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```
API endpoints available at:
* Health Check: `http://127.0.0.1:8000/health`
* System Information: `http://127.0.0.1:8000/api/v1/system`
* Dashboard Summary: `http://127.0.0.1:8000/api/v1/summary`
* Customer Directory: `http://127.0.0.1:8000/api/v1/customers`
* Model Evaluation: `http://127.0.0.1:8000/api/v1/model/evaluation`
* Interactive API Docs: `http://127.0.0.1:8000/docs`

Before migration, ensure the root `.env` contains a valid PostgreSQL `DATABASE_URL`.
If `.env` does not exist, create it from `.env.example` (PowerShell:
`Copy-Item .env.example .env`) and replace the placeholder URL. Do not overwrite an
existing `.env`. Batch-import the M2 pipeline exports with
`python -m backend.app.cli.import_pipeline --dry-run` to validate without committing, or
omit `--dry-run` to import.
The backend no longer silently falls back to SQLite when the URL is missing.
See [backend/README.md](./backend/README.md) for setup, routes, and constraints.

---

## 7. Verification & Automated Test Suites

### Frontend Verification
```bash
# Check TypeScript compilation and create production bundle
npm --prefix frontend run build

# Run ESLint linting verification (0 errors expected)
npm --prefix frontend run lint

# Run Prettier code style check
npm --prefix frontend run format:check
```

### Backend Verification
```bash
# Run backend automated test suite
python -m pytest -q
```

---

## 8. Academic Demonstration Walkthrough

When presenting Valora for academic evaluation:

1. **Preloader & Brand Reveal (`/`):**
   * Experience the minimal cinematic counter transitioning from 0% to 100%.
   * Observe the upward curtain lift and coordinated hero choreography.
2. **Marketing Overview:**
   * Review the problem framing, Bento platform showcase, and methodology breakdown.
   * Demonstrate the theme switcher (light/dark mode) in the navigation bar.
3. **Workspace Entry (`/app`):**
   * Click **"Explore Workspace"** to enter the analytics suite (instant evaluation access).
   * **Overview (`/app`):** Demo mode shows the illustrative dashboard; API mode shows measured summary KPIs and stored model-evaluation metrics. Historical trajectories and live recommendations are not currently supplied by the API.
   * **Customer Directory (`/app/customers`):** Search and paginate customer records in API mode; export is limited to the currently loaded API page.
   * **Customer Detail (`/app/customers/:id`):** API mode shows available profile, RFM, and 90-day forecast fields; unavailable values remain blank/unavailable.
   * **Customer Segments (`/app/segments`), Predictions (`/app/predictions`), and Insights (`/app/insights`):** These remain illustrative demo views; API mode does not imply they are live.

---

## 9. License & Academic Attribution
Developed as an academic capstone project (2026). Code and documentation are structured for reproducibility and demonstration readiness.
