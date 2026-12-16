# M2 — Auth and Data Isolation

**Size:** M (1–3 days)  
**Prerequisites:** M1 schema (`workspaces`, `datasets`, `dataset_id`)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Agent instructions
- Execute **one feature ID (`F-xx`) at a time**.
- Never commit secrets; use `.env.example` variable names only.
- Never leak PII (names, emails) or stack traces/file paths in logs or error responses.

## Tasks
- [x] **F-12 (P0)** API verifies the login token on every route except `/health` (and `/` + `/api/v1/system`). *(Implemented via `get_current_user` in `backend/app/core/auth.py`; tests in `tests/test_auth_and_isolation.py`.)*
  - **Acceptance:** Automated tests for missing token (`401`), invalid token (`401`), and expired token (`401`).
- [ ] **F-13 (P0)** Every query filters by the authenticated user's workspace. *(Per-user `owner_id` filtering is implemented and tested in `tests/test_auth_and_isolation.py`; multi-workspace `workspaces`/`datasets` table filtering awaits `F-08`.)*
  - **Acceptance:** Automated isolation test proves user A cannot read, modify, or delete user B's data.
- [ ] **F-14 (P1)** If using Supabase Postgres, add Row-Level Security (RLS) as a second safety layer.
- [ ] **F-15 (P1)** Rate limiting on upload and analyze endpoints.
- [ ] **F-16 (P1)** Production CORS allowlist; decide whether `/docs` is public or disabled in production.
- [ ] **F-17 (P1)** `"Delete my dataset"` and `"Delete my account data"` endpoints.
- [ ] **F-18 (P2)** Audit log (`audit_log`) for upload, delete, and retrain actions.
