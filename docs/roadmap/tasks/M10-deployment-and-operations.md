# M10 — Deployment and Operations

**Size:** M (1–3 days)  
**Prerequisites:** M9 and [TEAM_CONFIRMATION_CHECKLIST.md](../TEAM_CONFIRMATION_CHECKLIST.md) (item 6)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Security & operations checklists (verify alongside M10)
- [ ] Token verified on every protected route; short-lived tokens only.
- [ ] Every query scoped to workspace; tests prove isolation.
- [ ] Upload limits (size, rows, time) and rate limits active.
- [ ] No secrets in git; rotate if one ever leaked.
- [ ] CORS limited to real origins; security headers on website.
- [x] Health endpoint checks DB; structured logs remain to include request ID. *(`backend/app/api/routes/health.py` runs `SELECT 1`; request ID correlation still pending `F-50`.)*
- [ ] Error tracking and uptime alert configured.
- [ ] Daily DB backup; restore tested once.
- [ ] Release process (`tag → build → staging smoke test → production → smoke test`) and rollback tested.

## Tasks
- [ ] **F-89 (P0)** Choose hosting (suggested: static host for website, container host for API & worker, Supabase or managed Postgres for DB). Document rationale in an ADR.
- [ ] **F-90 (P0)** Production environment variables and secrets stored in the host, never in git.
- [ ] **F-91 (P0)** HTTPS everywhere, production CORS origin, security headers.
- [ ] **F-92 (P0)** Smoke test after deploy (`/health` endpoint + landing page + login page).
- [ ] **F-93 (P1)** Error tracking (e.g., Sentry) and uptime check.
- [ ] **F-94 (P1)** Database backup and a tested restore.
- [ ] **F-95 (P1)** Rollback steps written and tried once.
- [ ] **F-96 (P2)** Custom domain.
- [ ] **F-97 (P2)** Basic usage metrics: jobs per day, failures, time to train.
