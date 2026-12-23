# Implemented API and Frontend Integration

The checked-in OpenAPI snapshots in [`openapi.json`](openapi.json) and [`openapi.yaml`](openapi.yaml) match the current FastAPI routes and schemas. Live interactive documentation is also available at `/docs` and `/openapi.json` when running the backend in non-production environments. Routes are mounted at both the root and under `/api/v1`.

## Available Routes

| Route (`/api/v1`) | Purpose |
|---|---|
| `GET /health` | Service and optional database health |
| `GET /system` | Service name and version |
| `GET /summary` or `/dashboard/summary` | Snapshot totals, KPIs, segment breakdowns, insights, and model provenance |
| `GET /customers` | Filterable, sortable, paginated customer summaries |
| `GET /customers/{customer_id}` | Customer summary, latest RFM snapshot, and latest 90-day prediction |
| `GET /model/evaluation` or `/model-evaluation` | Stored split metrics, diagnostics (Gains/Lift, bootstrap, classifier check), and baseline comparisons |
| `GET /model/runs` | List saved model run history with seed, data hash, and artifact provenance |
| `GET /datasets` | List workspace datasets (`Demo` + user uploads) and active dataset ID |
| `PATCH /datasets/{dataset_id}` | Update editable dataset name, currency, forecast horizon, or auto-retrain cadence |
| `DELETE /datasets/{dataset_id}` | Permanently delete a user-owned dataset and its scoped predictions |
| `GET /datasets/{dataset_id}/export/customers.csv` | Download formula-injection-protected customer CSV export |
| `DELETE /workspace` | Permanently delete a user's entire workspace, datasets, upload history, and saved mappings |
| `GET /workspace/members` | List collaborators invited to the user's store workspace |
| `POST /workspace/members` | Invite a teammate by email with editor or viewer role |
| `DELETE /workspace/members/{member_id}` | Remove a teammate from the workspace |
| `GET /audit-logs` | List recent dataset upload, update, and deletion audit trail events |
| `GET /actions` | Prioritized follow-up queues (`Best going quiet`, `Likely to buy soon`, `Sleeping`) |
| `POST /uploads/preview` | Inspect CSV headers, date/decimal formatting, column mapping, and pre-flight validation |
| `POST /uploads/analyze` | Queue CSV cleaning, RandomForest CLV training, RFM scoring, and database persistence |
| `GET /uploads` | List recent CSV upload and modeling jobs (with attached validation reports) |
| `GET /uploads/{job_id}` | Inspect upload job progress, row counts, validation report, and completion status |
| `POST /uploads/{job_id}/cancel` | Cancel a queued or processing CSV upload job |
| `POST /uploads/{job_id}/retry` | Retry a failed or cancelled CSV upload job |

Analytics endpoints (`/summary`, `/customers`, `/customers/{customer_id}`, `/model/evaluation`, `/actions`) accept an optional `datasetId` query parameter to target a specific workspace dataset. Customer list pagination uses `page` (1-based, default 1) and `pageSize` (default 10, maximum 100). Optional list query parameters are `q`, `segment`, `churnRisk`, `country`, `sort`, and `dir`. Errors use the `{ "error": { "code", "message", "field" } }` contract. Monetary values preserve sign because returns and credit adjustments are not clipped; absent attributes remain `null`.

## Frontend Integration

The frontend connects to `VITE_API_BASE_URL` (default `http://localhost:8000`) and displays clean empty states whenever database tables are unpopulated.

Run the frontend with `npm --prefix frontend/web run dev`. See [`frontend/web/.env.example`](../../frontend/web/.env.example) for client configuration.

## Setup References

- Backend setup and PostgreSQL-only runtime requirement: [`backend/README.md`](../../backend/README.md)
- M2 export and import mapping: [`docs/data/output_contract.md`](../data/output_contract.md)
- Migration and test commands: [`docs/testing/README.md`](../testing/README.md)

## Action queue and evaluation additions

GET /api/v1/actions returns nullable email on each queue item for the owner only. Collaborators receive null in this endpoint. Other customer detail permissions are unchanged. Treat these responses as private. GET /api/v1/model/evaluation keeps existing diagnostics.rollingWindows rows and may include trainingCutoff, evaluationStart, evaluationEndExclusive, bias and previous90Mae. See [window conventions](../data/second_dataset_validation.md).

### Dataset metadata and errors

PATCH /api/v1/datasets/{dataset_id} changes the horizon for future training. Read the published horizon from GET /api/v1/model/evaluation for the selected dataset. Saving the same retrainSchedule preserves the next due time. Currency is a label and does not convert amounts.

For an unhandled API error, use the X-Request-ID response header or error.requestId when reporting the failure. Both identify the same request. The server replaces invalid incoming IDs.

---

[← Documentation Home](../README.md) · [API Modules Chapter](../report/06-MODULES-OF-THE-SYSTEM.md)
