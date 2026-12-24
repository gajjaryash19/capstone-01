# 3. Project Profile

> **Note:** Institutional and team metadata marked `[To be provided]` must be filled in by the student team before final submission. No personal or institutional details have been fabricated.

| Item | Details |
|---|---|
| **Project title** | Vyora — Customer Revenue Forecasting & Analytics Platform |
| **Project type** | Capstone project |
| **Domain** | Retail analytics, customer revenue forecasting, and applied machine learning |
| **Platform** | Full-stack web application (responsive desktop & mobile browser support) |
| **Team members** | `[To be provided: Student name(s) and enrolment number(s)]` |
| **Project guide** | `[To be provided: Guide name, designation, and GitHub username]` |
| **Project coordinator** | `[To be provided: Coordinator name]` |
| **Department** | `[To be provided: Department name]` |
| **Institution** | `[To be provided: Institution name]` |
| **Academic year** | `[To be provided: Academic year]` |
| **Project duration** | `[To be provided: Duration / semester dates]` |
| **Front end** | React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query 5, Recharts 3, GSAP 3, Lenis, Motion |
| **Back end** | Python 3.11+ (3.14 in CI/Docker), FastAPI 0.165, Uvicorn, SQLAlchemy 2, Alembic, Pydantic v2 |
| **Database** | PostgreSQL 16+ with Row-Level Security (RLS) |
| **Authentication** | Supabase Auth (email/password & Google OAuth, ES256/RS256 JWKS + optional HS256 fallback) |
| **Machine learning** | Python, pandas, NumPy, SciPy, scikit-learn (`RandomForestRegressor`, `Ridge`, `GradientBoostingRegressor`), shared `clv_core/` |
| **Background processing** | PostgreSQL-backed worker (`backend/app/worker.py`) using `SELECT ... FOR UPDATE SKIP LOCKED` |
| **Testing & QA** | Pytest (with branch coverage), Vitest, MSW, Playwright, Axe, Lighthouse CI, Trivy |
| **Deployment target** | Docker Compose (local/self-hosted), Render/Fly.io/Railway (API + worker), Supabase (PostgreSQL + Auth), Vercel/Netlify/Cloudflare Pages (web client) |
| **Source code repository** | <https://github.com/gajjaryash19/capstone-01> *(keep private & merge to `main` per guide instructions)* |
| **Live demo** | `[To be provided if deployed publicly]` |
| **Benchmark dataset** | UCI Online Retail II (`10.24432/C5CG6D`, CC BY 4.0) — see `ml/data/README.md` |
| **License** | MIT (per `CITATION.cff`; confirm LICENSE file before public release) |

---

**Navigation:** [← Previous: 2. Project Definition](02-PROJECT-DEFINITION.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 4. Tools and Technology →](04-TOOLS-AND-TECHNOLOGY.md)
