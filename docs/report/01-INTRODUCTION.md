# 1. Introduction

## 1.1 Background

Small and medium-sized retail and e-commerce businesses accumulate detailed transactional histories—invoice numbers, product SKUs, order timestamps, unit prices, quantities, returns, and customer identifiers. In practice, however, most store owners either inspect only aggregate historical totals or rely on opaque third-party SaaS tools whose revenue calculations silently drop returns, hide evaluation error, or lock data behind proprietary pipelines.

Forecasting near-term customer revenue is inherently noisy and skewed: a large share of historical buyers place zero orders in any given 90-day window, cancellations and returns produce negative net revenue, and a small fraction of repeat accounts drive disproportionate revenue. Honest analytics therefore requires keeping signed net revenue intact, avoiding future-data leakage during evaluation, comparing machine learning models against transparent baselines, and pairing forecasts with plain-language, rule-based customer cohorts.

**Vyora** (`capstone-01`) addresses this gap by combining a reproducible offline research pipeline (benchmarked on the public UCI Online Retail II dataset) with a multi-tenant web application where authenticated store owners can upload their own order CSV exports, validate data formatting before training, generate signed 90-day net-revenue forecasts, inspect model diagnostics, and act on prioritized retention queues.

## 1.2 Purpose of the Project

The purpose of Vyora is to deliver a transparent, maintainable, and multi-tenant customer revenue forecasting and analytics platform that:

1. Computes **signed net revenue** across sales, cancellations, and returns without silently clipping negative values.
2. Produces **leakage-free 90-day net-revenue forecasts** (explicitly framed as a fixed-horizon revenue proxy, not lifetime profit or causal marketing impact) benchmarked honestly against simple baselines and probabilistic/linear reference models.
3. Shares a **single source of truth (`clv_core/`)** between offline research training (`ml/`) and live user-uploaded CSV scoring (`backend/`).
4. Enforces strict **per-tenant isolation** in both application queries and PostgreSQL Row-Level Security (RLS), alongside verified-email workspace sharing.
5. Renders **explicit unavailable/empty states** instead of inventing placeholder figures when optional fields or datasets are absent.

## 1.3 Overview of the System

Vyora consists of four coordinated parts:

- **Web Client (`frontend/web/`):** A React 19, TypeScript, Vite 8, and Tailwind CSS 4 single-page application offering a public narrative landing experience (`/`), legal notices (`/privacy`, `/terms`), Supabase-backed authentication screens (`/login`, `/signup`, `/forgot-password`, `/reset-password`), and a protected analytics workspace (`/app/*`) covering Overview Analytics, Customer Directory, Customer Profile, Model Evaluation, 90-Day Predictions, RFM Segments, Insights & Action Center, CSV Upload & Training, and Profile & Settings.
- **API Server & Background Worker (`backend/`):** A FastAPI and SQLAlchemy 2 service backed exclusively by PostgreSQL 16 (with Alembic migrations and Row-Level Security) plus a PostgreSQL-backed asynchronous worker (`backend/app/worker.py`) that trains user CSV uploads and executes scheduled retrains using `SELECT ... FOR UPDATE SKIP LOCKED`.
- **Shared Analytics Core (`clv_core/`):** A framework-independent Python package implementing transaction cleaning rules, leakage-free RFM feature snapshot construction, `RandomForestRegressor` training, benchmark models (`LinearRidgeBaseline`, `BGNBD_GammaGamma`, naive baselines), diagnostics, and deterministic rule-based RFM segmentation.
- **Offline ML Pipeline (`ml/`):** Reproducible Python scripts for profiling, cleaning, training, rolling-origin evaluation, cleaning-policy sensitivity analysis, and exporting small benchmark artifacts (`ml/data/exports/`) from the UCI Online Retail II workbook.

Primary user groups are **Guest Visitors** (unauthenticated homepage and legal pages), **Workspace Owners** (full access to their own uploaded datasets, team invites, CSV training, exports, and deletion), **Shared Editors** (read and update metadata on shared workspaces with verified email JWTs), and **Shared Viewers** (read-only access to shared workspaces and the read-only `system` demo dataset). Full role permissions are specified in section 8.

## 1.4 Intended Audience

This report is written for:

- **Academic evaluators, project guides, and examiners** assessing architecture, data integrity, machine learning rigor, security, testing, and documentation completeness.
- **Software engineers and reviewers** inspecting setup instructions, API contracts (`docs/api/openapi.yaml`), database schema, and operational runbooks.
- **Store owners and analysts** evaluating how Vyora interprets transaction exports, flags formatting issues, and presents forecasts with explicit limitations.

## 1.5 Organisation of This Document

| Section | File | Contents |
|---|---|---|
| 1 | [01-INTRODUCTION.md](01-INTRODUCTION.md) | Background, purpose, system overview, audience, and document map |
| 2 | [02-PROJECT-DEFINITION.md](02-PROJECT-DEFINITION.md) | Problem statement, numbered objectives, scope, assumptions, constraints, and deliverables |
| 3 | [03-PROJECT-PROFILE.md](03-PROJECT-PROFILE.md) | Key project facts, team placeholders, technology summary, and links |
| 4 | [04-TOOLS-AND-TECHNOLOGY.md](04-TOOLS-AND-TECHNOLOGY.md) | Stack justifications, development tools, requirements, and deployment topology |
| 5 | [05-FEASIBILITY-STUDY.md](05-FEASIBILITY-STUDY.md) | Technical, economic, operational, schedule, legal/ethical feasibility, and risks |
| 6 | [06-MODULES-OF-THE-SYSTEM.md](06-MODULES-OF-THE-SYSTEM.md) | Module catalogue, API conventions, endpoints, examples, and ML module specification |
| 7 | [07-FEATURES-OF-THE-SYSTEM.md](07-FEATURES-OF-THE-SYSTEM.md) | Features by role, platform features, security controls, and known security gaps |
| 8 | [08-USERS-OF-THE-SYSTEM.md](08-USERS-OF-THE-SYSTEM.md) | User roles, permissions matrix, technical profile, and access paths |
| 9 | [09-ARCHITECTURE-DIAGRAM.md](09-ARCHITECTURE-DIAGRAM.md) | System architecture, ML pipeline diagram, and Architecture Decision Records (ADRs) |
| 10 | [10-UML-DIAGRAMS.md](10-UML-DIAGRAMS.md) | Class, use case, sequence, and activity diagrams (PNG) |
| 11 | [11-DATABASE-DESIGN.md](11-DATABASE-DESIGN.md) | Database choice, ER diagram (PNG), complete 12-table data dictionary, constraints, and indexes |
| 12 | [12-GUI-DESIGN.md](12-GUI-DESIGN.md) | Design approach, screen map, and real UI screenshots (including empty and error states) |
| 13 | [13-MIS-REPORTS-DESIGN.md](13-MIS-REPORTS-DESIGN.md) | Management report catalogue, standards, sample layouts, and simplified SQL queries |
| 14 | [14-CONCLUSION-AND-FUTURE-SCOPE.md](14-CONCLUSION-AND-FUTURE-SCOPE.md) | Summary, objectives achieved, testing and coverage results, limitations, future scope, and learnings |

---

**Navigation:** [Report Index](README.md) · [Docs Home](../README.md) · [Next: 2. Project Definition →](02-PROJECT-DEFINITION.md)
