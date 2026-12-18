# M6 — API v2

**Size:** M (1–3 days)  
**Prerequisites:** M2, M4, and alongside M5  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Target endpoints (under `/api/v1`)
| Endpoint | Purpose | Login required |
|---|---|---|
| `GET /health` | Service and DB status | No |
| `GET /datasets`, `POST /datasets`, `DELETE /datasets/{id}` | Manage datasets | Yes |
| `POST /uploads/preview` | Preview columns + validation | Yes |
| `POST /uploads/analyze` | Start job | Yes |
| `GET /uploads`, `GET /uploads/{id}` | Job list and status | Yes |
| `GET /datasets/{id}/summary` | KPIs | Yes |
| `GET /datasets/{id}/customers`, `/customers/{cid}` | List, profile | Yes |
| `GET /datasets/{id}/predictions` | Forecasts | Yes |
| `GET /datasets/{id}/model-runs`, `/model-evaluation` | Accuracy, history | Yes |
| `GET /datasets/{id}/actions` | Action lists (who to contact) | Yes |
| `GET /datasets/{id}/export/customers.csv` | Export | Yes |

## Tasks
- [ ] **F-49 (P0)** Implement the dataset-scoped routes above; keep old routes working until the frontend migrates.
- [ ] **F-50 (P1)** One consistent error format everywhere; request ID in every log and response.
- [x] **F-51 (P1)** Pagination, sort, and filter limits on list endpoints. *(`backend/app/api/routes/customers.py` & `uploads.py`)*
- [ ] **F-52 (P1)** Keep `docs/api/openapi.json` in sync; add a CI check.
- [ ] **F-53 (P1)** CSV export with protection against spreadsheet formula injection (cells starting with `=`, `+`, `-`, `@`). *(Frontend `frontend/src/lib/csv.ts` sanitizes all exported cells and is unit-tested; backend `GET /datasets/{id}/export/customers.csv` awaits `M6`.)*
- [ ] **F-54 (P2)** Short-lived caching for summary endpoints.
