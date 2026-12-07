# Decisions pending (open one GitHub issue per item; record result as an ADR)
Status: unapproved. Do not treat as settled. The implemented backend schemas and
OpenAPI document are available for parallel frontend work; use mock data until the
team approves the data policy and a real PostgreSQL integration environment is available.

## Data and product approvals (block official data use, not frontend implementation)
1. Data policy: cancellation/return treatment, signed net revenue, missing Customer ID handling, duplicate/non-product exclusions, and cutoff schedule
2. Prediction output and model use: fields, cutoff/horizon/run metadata, acceptable evaluation, and intended use
3. Whether/when the prototype UI should consume the current API instead of mock data
4. Product decisions for segmentation, churn classifications, insights, and historical trajectories

## Implemented interfaces (not awaiting design approval to start frontend work)
- Backend API schemas and route definitions are implemented and represented in `docs/api/openapi.json`.
- Current service routes are health, system metadata, summary, customer list/detail, and model evaluation. The frontend may build against these schemas or continue with deterministic mock data.
- Segment browsing, prediction browsing, and insights/recommendations endpoints are not implemented. Do not infer labels or invent these analytics to fill that gap; see `docs/api/README.md`.

## Source-document conflicts to resolve (M1 decides)
- MVP integration window differs across documents (23 Nov-1 Dec vs 30 Nov-6 Dec vs 25 Nov-3 Dec)
- Feature freeze: 2 Dec (M1 guide) vs 12-14 Dec (blueprint)
- Who owns customer analytics/RFM: M2+M3 (explanation) vs data pipeline/M2 (blueprint)

## Also unapproved
Hosting provider, baseline model, rounding/currency display, retraining cadence, member-to-role assignment.
