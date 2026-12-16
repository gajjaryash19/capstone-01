# M9 — Containers and CI/CD

**Size:** M (1–3 days)  
**Prerequisites:** M4 (worker architecture) and M0 (`F-05` pinned Python/Node)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Tasks
- [x] **F-81 (P0)** Backend image: pinned Python, multi-stage build, non-root user, healthcheck. *(Implemented in `backend/Dockerfile` with `python:3.14-slim`, `appuser`, and `/health` check.)*
- [ ] **F-82 (P0)** Worker image (same codebase, different start command).
- [x] **F-83 (P0)** Frontend image: build static files, serve with a small web server; runtime API URL via config. *(Implemented in `frontend/Dockerfile`, `frontend/docker/nginx.conf`, and `frontend/docker/40-vyora-env.sh`.)*
- [ ] **F-84 (P0)** `docker compose` for local use: `web`, `api`, `worker`, `postgres`. *(Implemented for `db`, `migrate`, `api`, `web` in `docker-compose.yml`; add `worker` once `F-29`/`F-82` is built.)*
  - **Acceptance:** A fresh machine runs the full stack using only the `README.md` instructions.
- [ ] **F-85 (P1)** `.dockerignore` files; image size check; image vulnerability scan. *(Root `.dockerignore` exists; image size check and vulnerability scan still open.)*
- [x] **F-86 (P1)** Migrations run as a separate one-off step, not hidden inside app start. *(Implemented as the `migrate` service in `docker-compose.yml` running `alembic upgrade head` before `api` starts.)*
- [ ] **F-87 (P1)** CI pipeline order: `lint` → `tests` → `build images` → `scan` → (`main` only) `deploy to staging`.
- [ ] **F-88 (P2)** Separate `dev`, `staging`, and `production` settings.
