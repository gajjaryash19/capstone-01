# 8. Users of the System

## 8.1 User Roles

Vyora supports **four human roles** plus **one internal system role** (the asynchronous background worker). There is intentionally no global super-admin panel inside the web app; operational database administration happens via audited CLI utilities (`backend/app/cli/`) and PostgreSQL/Supabase dashboards.

| Role | Description | Authentication |
|---|---|---|
| **Guest Visitor** | Unauthenticated visitor browsing the homepage (`/`), interactive sample workbench, legal pages, and auth entry points | None |
| **Workspace Owner** | Authenticated store owner or analyst who owns a private workspace, uploads CSVs, invites collaborators, and manages deletion/retention | Supabase JWT (`sub` = `owner_id`) |
| **Shared Editor** | Team collaborator invited to another owner's workspace with `role = "editor"` | Supabase JWT with verified email (`email_verified: true`) matching `workspace_members.member_email` |
| **Shared Viewer** | Team collaborator invited to another owner's workspace with `role = "viewer"` | Supabase JWT with verified email (`email_verified: true`) matching `workspace_members.member_email` |
| **Operator / Worker** *(system)* | Containerized `backend/app/worker.py` process and CLI utilities running migrations, seeding demo exports, and processing `upload_jobs` | Database credentials (`DATABASE_URL`), never exposed to browsers |

## 8.2 Permissions Matrix

| Action / Resource | Guest | Shared Viewer | Shared Editor | Workspace Owner | Operator / CLI |
|---|:---:|:---:|:---:|:---:|:---:|
| View homepage (`/`), `/privacy`, `/terms` | Yes | Yes | Yes | Yes | — |
| Sign up / sign in / reset password | Yes | Yes | Yes | Yes | — |
| Check `GET /health` & `GET /system` | Yes | Yes | Yes | Yes | Yes |
| View read-only `system` demo dataset | No | Yes | Yes | Yes | Yes |
| View workspace analytics (`/summary`, `/customers`, `/predictions`, `/evaluation`, `/model/runs`, `/actions`) | No | Yes *(shared)* | Yes *(shared)* | Yes *(own)* | Yes |
| Export customer CSV (`/datasets/{id}/export/customers.csv`) | No | Yes *(shared)* | Yes *(shared)* | Yes *(own)* | Yes |
| Update dataset metadata (`PATCH /datasets/{id}`: name, currency, horizon, retrain schedule) | No | No | Yes *(shared)* | Yes *(own)* | — |
| Preview/upload CSV & train model (`POST /uploads/preview`, `/uploads/analyze`) | No | No | No | Yes *(own)* | — |
| View, cancel, or retry upload jobs (`/uploads*`) | No | No | No | Yes *(own)* | Worker processes |
| Invite or remove collaborators (`/workspace/members*`) | No | No | No | Yes *(own)* | — |
| View tenant audit trail (`GET /audit-logs`) | No | No | No | Yes *(own)* | DB access |
| Delete a dataset (`DELETE /datasets/{id}`) | No | No | No | Yes *(own)* | — |
| Delete entire workspace (`DELETE /workspace`) | No | No | No | Yes *(own)* | — |
| Run Alembic migrations, seed `system` demo, inspect stale jobs | No | No | No | No | Yes |

> **Fail-closed guarantee:** Anonymous Supabase tokens (`is_anonymous: true`) and JWTs lacking a verified top-level `email_verified: true` claim receive **zero access** to another owner's workspace even if their email string appears in `workspace_members`.

## 8.3 User Characteristics

- **Guest Visitors:** Prospective evaluators or store owners exploring Vyora's methodology and sample cohort output; zero prior domain training required.
- **Workspace Owners (SMB Store Owners / Analysts):** Comfortable exporting `.csv` order histories from e-commerce platforms or spreadsheets; **no Python, SQL, or ML expertise required**. Domain concepts (RFM, MAE, RMSE, `p_active`, cutoff) are explained inline via `GlossaryTerm` tooltips and the 3-step onboarding card.
- **Shared Editors & Viewers (Marketing / Retention / Finance Staff):** Non-technical business users reviewing customer lists, prioritized outreach queues, CSV exports, and revenue forecasts inside a shared store workspace.
- **Operators / Developers:** Engineers familiar with Docker Compose, PostgreSQL, Alembic, Uvicorn, and structured log correlation (`X-Request-ID`).

## 8.4 How Users Access the System

- **Web browser (all human roles):** Desktop, tablet, or mobile browser targeting the deployed SPA origin (local Vite dev `http://localhost:5173`, Docker Nginx `http://localhost:8080`, or production HTTPS URL).
- **Protected-route flow:** Opening any `/app/*` deep link (e.g., `/app/predictions`) while unauthenticated redirects to `/login` and restores the original destination after sign-in.
- **API clients (evaluators / automation):** Authenticated REST calls to `/api/v1/*` with `Authorization: Bearer <jwt>`, documented in `docs/api/openapi.yaml`.
- **CLI / worker (operators):** Commands executed from repository root (`python -m alembic upgrade head`, `python -m backend.app.worker`, `python -m backend.app.cli.verify_supabase`).

---

**Navigation:** [← Previous: 7. Features of the System](07-FEATURES-OF-THE-SYSTEM.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 9. Architecture Diagram →](09-ARCHITECTURE-DIAGRAM.md)
