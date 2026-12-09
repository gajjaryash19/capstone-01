# Implemented API and Frontend Integration

The checked-in OpenAPI snapshot in [`openapi.json`](openapi.json) matches the current FastAPI routes and schemas. Live interactive documentation is also available at `/docs` and `/openapi.json` when running the backend. Routes are mounted at both the root and under `/api/v1`.

## Available Routes

| Route (`/api/v1`) | Purpose |
|---|---|
| `GET /health` | Service and optional database health |
| `GET /system` | Service name and version |
| `GET /summary` or `/dashboard/summary` | Snapshot totals, KPIs, segment breakdowns, insights, and model provenance |
| `GET /customers` | Filterable, sortable, paginated customer summaries |
| `GET /customers/{customer_id}` | Customer summary, latest RFM snapshot, and latest 90-day prediction |
| `GET /model/evaluation` or `/model-evaluation` | Stored split metrics and measured MAE/RMSE baseline comparisons |
| `POST /uploads/preview` | Inspect uploaded CSV headers, sample rows, and inferred column mappings |
| `POST /uploads/analyze` | Queue CSV cleaning, RandomForest CLV training, RFM scoring, and database persistence |
| `GET /uploads` | List recent CSV upload and modeling jobs |
| `GET /uploads/{job_id}` | Inspect upload job progress, row counts, and completion status |

Customer list pagination uses `page` (1-based, default 1) and `pageSize` (default 10, maximum 100). Optional list query parameters are `q`, `segment`, `churnRisk`, `country`, `sort`, and `dir`. Errors use the `{ "error": { "code", "message", "field" } }` contract. Monetary values preserve sign because returns and credit adjustments are not clipped; absent attributes remain `null`.

## Frontend Integration

The frontend connects to `VITE_API_BASE_URL` (default `http://localhost:8000`) and displays clean empty states whenever database tables are unpopulated.

Run the frontend with `npm --prefix frontend run dev`. See [`frontend/.env.example`](../../frontend/.env.example) for client configuration.

## Setup References

- Backend setup and PostgreSQL-only runtime requirement: [`backend/README.md`](../../backend/README.md)
- M2 export and import mapping: [`docs/data/output_contract.md`](../data/output_contract.md)
- Migration and test commands: [`docs/testing/README.md`](../testing/README.md)
