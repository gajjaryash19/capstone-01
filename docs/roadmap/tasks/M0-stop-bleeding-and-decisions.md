# M0 — Stop the Bleeding and Decide

**Size:** S (under a day per task)  
**Prerequisites:** [TEAM_CONFIRMATION_CHECKLIST.md](../TEAM_CONFIRMATION_CHECKLIST.md)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Agent instructions
- Execute **one feature ID (`F-xx`) at a time**.
- Do not change unrelated files.
- Finish only when code, tests, docs, and lint/tests pass, then tick the box here and in `PROJECT_PLAN_V2.md`, and add one line to `CHANGELOG.md`.

## Tasks
- [x] **F-01 (P0)** Block all data-changing API calls without a valid login. *(Implemented in `backend/app/core/auth.py` + `uploads.py`; covered by `tests/test_auth_and_isolation.py` — requires PostgreSQL + `backend/requirements.txt` to execute locally.)*
  - **Acceptance:** Upload/mutation endpoint without a valid token returns `401`.
- [x] **F-02 (P0)** Stop uploads from deleting other data (temporary fix until workspaces exist). *(Implemented in `backend/app/services/csv_upload_service.py` + `0004_per_user_isolation.py`; covered by `test_per_user_isolation_and_non_destructive_uploads`.)*
  - **Context:** Verified `csv_upload_service.py` contains no `delete` statements and scopes runs by `owner_id` and `dataset_id = job.job_id`.
  - **Acceptance:** Test shows old data survives or is clearly scoped.
- [ ] **F-03 (P0)** Team approves data policy; change status from `proposed` to `approved`; update `model_run.json` status.
  - **Acceptance:** Data policy doc status updated to `approved` after M1+M3 confirmation.
- [ ] **F-04 (P0)** Write the Claims Policy into `README.md` and `docs/`; fix wording in the app. *(Claims Policy and rule-based badges are present in `README.md` & workspace UI; Valora vs. Vyora naming decision still open in [TEAM_CONFIRMATION_CHECKLIST.md](../TEAM_CONFIRMATION_CHECKLIST.md).)*
  - **Rules:**
    - Say: *"90-day signed net-revenue forecast"*, *"compared with simple baselines"*, *"tested on past data the model never saw"*.
    - Do not say: *"accurate"*, *"lifetime value"*, *"AI churn prediction"* (unless a trained churn model exists), *"increases profit"*.
    - Always show the baseline next to the model, and link to *"Known limitations"* on result pages.
    - Use `"Valora"` (product name) and `"CLV Prediction Platform"` (project title) consistently everywhere.
- [ ] **F-05 (P1)** Align Python/Node versions in `README.md` and CI (`.github/workflows/ci.yml`); pin them. *(CI & Dockerfiles pin Python `3.14` and Node `24`; `README.md` & `docs/setup.md` documented; local `.python-version`/`.nvmrc` pins optional.)*
- [ ] **F-06 (P1)** Create GitHub issues from [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md); add milestone labels; set branch protection on `main`.
