# 10. UML Diagrams

All UML diagrams in this section are rendered directly as PNG images in `docs/diagrams/` reflecting the implemented classes, endpoints, database tables, and processing lifecycle.

## 10.1 Class Diagram

![UML Class Diagram](../diagrams/class-diagram.png)

*Figure 10.1: Core SQLAlchemy ORM domain models (`backend/app/db/models/`), value objects (`AuthenticatedUser`, `RfmClassification`), and key service helper (`PipelineImporter`).*

The domain model separates tenant administration (`Workspace`, `WorkspaceMember`, `Dataset`), analytical entities (`Customer`, `CustomerMetric`), model lifecycle (`ModelRun`, `Prediction`, `EvaluationMetric`), operational upload tracking (`UploadJob`, `ValidationReport`), and audit/usability support (`AuditLog`, `ColumnMappingPreset`). Composite keys `(owner_id, dataset_id, customer_id)` enforce tenant scoping across class associations.

## 10.2 Use Case Diagram

![UML Use Case Diagram](../diagrams/use-case.png)

*Figure 10.2: Actors and functional boundaries across Guest Visitors, Workspace Owners, Shared Collaborators (Editor/Viewer), Supabase Auth, and the background worker process.*

Guest Visitors access only public narrative/legal routes and authentication entry points. Authenticated owners control the full upload-to-insight lifecycle, team invitations, and destructive deletions. Shared Editors can view analytics and modify editable dataset metadata (`PATCH`), while Shared Viewers remain strictly read-only. Supabase Auth handles identity issuance externally; `worker.py` asynchronously executes training and scheduled retrains.

## 10.3 Sequence Diagrams

### 10.3.1 Authentication & RLS-Scoped Query

![Sequence Diagram: Authentication and RLS Query](../diagrams/sequence-auth-query.png)

*Figure 10.3: End-to-end flow for Supabase login, JWKS JWT verification, RLS session binding, and tenant-scoped query execution.*

The browser obtains a JWT directly from Supabase Auth and sends it on API calls via `Authorization: Bearer`. FastAPI validates the token signature using cached JWKS public keys (fetching `/.well-known/jwks.json` only on cache miss or rotation), extracts `user_id` and verified top-level email, and calls `set_rls_owner()` before executing any query so PostgreSQL enforces Row-Level Security even if a query filter were ever omitted.

### 10.3.2 CSV Upload, Worker Training & Polling

![Sequence Diagram: CSV Upload and Worker Training](../diagrams/sequence-csv-upload.png)

*Figure 10.4: Asynchronous CSV ingestion, preset lookup, background worker claiming (`SKIP LOCKED`), `clv_core/` execution, artifact persistence, and status polling.*

Previewing a CSV returns auto-detected mapping, remembered `column_mapping_presets`, and a 5-row date/amount check without writing a dataset. Submitting `analyze` inserts a `queued` job and returns `202 Accepted` immediately. The worker atomically claims the job with `FOR UPDATE SKIP LOCKED`, runs `clv_core/` cleaning/features/training/scoring, writes the `.joblib` model binary with SHA-256 digest, persists `model_runs`/`predictions`/`evaluation_metrics`/`validation_reports`, and responds to status polling.

## 10.4 Activity Diagram

![Activity Diagram: Upload Job Lifecycle](../diagrams/activity-upload-lifecycle.png)

*Figure 10.5: State transitions and six active processing stages of an `upload_jobs` record, including validation/quota rejection, user cancellation, runtime failure, and retry.*

Requests that violate schema rules, size limits, or rate limits fail fast with `422` or `429`. Accepted jobs advance sequentially through `Validating`, `Cleaning`, `Features`, `Training`, `Evaluating`, and `Saving` to `completed`. Users can cancel active jobs before `Saving`, transitioning them to `cancelled`. Both `cancelled` and `failed` jobs retain their saved payload so `POST /api/v1/uploads/{job_id}/retry` can re-queue them without re-uploading the CSV.

---

**Navigation:** [← Previous: 9. Architecture Diagram](09-ARCHITECTURE-DIAGRAM.md) · [Report Index](README.md) · [Docs Home](../README.md) · [Next: 11. Database Design →](11-DATABASE-DESIGN.md)
