# Implemented API and frontend handoff

The checked-in OpenAPI snapshot in [`openapi.json`](openapi.json) matches the app's current
route and schema set. It can be regenerated from FastAPI at `/openapi.json`; interactive
docs are served at `/docs`. Routes are available both at the root and under `/api/v1`.

## Available read-only routes

| Route (`/api/v1`) | Purpose |
|---|---|
| `GET /health` | Liveness status |
| `GET /system` | Service name/version |
| `GET /summary` or `/dashboard/summary` | Snapshot totals, available KPIs, and model provenance |
| `GET /customers` | Filterable/sortable paginated customer summaries |
| `GET /customers/{customer_id}` | Customer summary, latest RFM snapshot, and latest prediction |
| `GET /model/evaluation` or `/model-evaluation` | Stored split metrics and measured MAE/RMSE baseline comparisons |

Customer list pagination uses `page` (1-based, default 1) and `pageSize` (default 10,
maximum 100). Optional list query parameters are `q`, `segment`, `churnRisk`, `country`,
`sort`, and `dir`. Errors use the common `{ "error": { "code", "message", "field" } }`
shape. Monetary values are GBP and can be negative because revenue is signed; absent
classifications and unsupported analytics are represented as `null` or empty arrays.

## Frontend integration decision

The frontend defaults to deterministic demo data. Set `VITE_DATA_MODE=api` and configure
`VITE_API_BASE_URL` to connect the overview summary/evaluation, paginated customer
directory, and customer detail/profile to the backend. The live views treat backend
values as optional/nullable and describe forecasts as signed 90-day net revenue, not
lifetime profit. Customer CSV export in API mode contains only the currently loaded page.
Predictions browsing, segment analytics, insight recommendations, and historical
trajectories remain demo-only and are explicitly identified as sample views.

Run the frontend with `npm --prefix frontend run dev`. The example environment file is
[`frontend/.env.example`](../../frontend/.env.example); use the documented backend setup
to provide imported data before switching to API mode.

No backend endpoints currently provide segment browsing, prediction browsing, segment
analytics, action/insight recommendations, historical trajectories, or customer
classification. These are deferred rather than guessed. Add them only after product and
data owners approve defensible definitions. `docs/API_CONTRACT.md` is a historical
proposal and is not the contract.

## Setup references

- Backend setup and the PostgreSQL-only runtime requirement: [`backend/README.md`](../../backend/README.md)
- M2 export and import mapping: [`docs/data/output_contract.md`](../data/output_contract.md)
- Migration and test commands: [`docs/testing/README.md`](../testing/README.md)
