# M4 — Jobs and Model Registry

**Size:** M (1–3 days)  
**Prerequisites:** M1 (`clv_core` + `upload_jobs` / `model_runs` schema v2)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Tasks
- [ ] **F-29 (P0)** Move training out of the web process into a separate worker (a database-backed job table is enough).
  - **Acceptance:** Restarting the API does not lose jobs; stuck jobs transition to `"failed"` with a clear message.
- [ ] **F-30 (P0)** Job stages and progress shown in UI (`validating`, `cleaning`, `features`, `training`, `evaluating`, `saving`).
- [ ] **F-31 (P1)** Save each trained model artifact with version, `seed`, `data_hash`, and `code_version`.
- [ ] **F-32 (P1)** Keep history of model runs per dataset and allow viewing an older run.
- [ ] **F-33 (P2)** Retry and cancel job.
