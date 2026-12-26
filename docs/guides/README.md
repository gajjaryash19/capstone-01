# Guides, Operations & Architecture Decisions (`docs/guides/`)

Setup, authentication, deployment, incident recovery, architecture decisions, and end-user CSV upload guides.

## Documents

| Guide | Audience | Description |
|---|---|---|
| [setup.md](setup.md) | Developers | Full local setup with Docker Compose or Python/Node/PostgreSQL host tooling |
| [SUPABASE_AUTH_SETUP.md](SUPABASE_AUTH_SETUP.md) | Developers & Operators | Supabase Auth URL allowlists, email/OAuth setup, and `custom_access_token_hook` |
| [DEPLOYMENT_AND_HOSTING.md](DEPLOYMENT_AND_HOSTING.md) | Operators | Hosting topology (`F-89`), env separation, DB role isolation, backups & restore drills |
| [RUNBOOKS.md](RUNBOOKS.md) | Operators | Stuck job recovery, Alembic rollback, rate-limit/CORS troubleshooting, `X-Request-ID` tracing |
| [ADR.md](ADR.md) | Engineers & Evaluators | Concise Architecture Decision Records (`ADR-001`–`ADR-004`, `ADR-007`) |
| [USER_CSV_UPLOAD_GUIDE.md](USER_CSV_UPLOAD_GUIDE.md) | Store Owners | Preparing order CSVs, checking date/decimal previews, tracking jobs & campaign exports |

---

[← Documentation Home](../README.md) · [Capstone Report Index](../report/README.md)
