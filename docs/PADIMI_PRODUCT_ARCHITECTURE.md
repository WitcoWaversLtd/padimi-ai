# PADIMI PRODUCT ARCHITECTURE

Version: 1.0
Date: 2026-12-21
Owner: Witco Wavers Ltd
Status: Authoritative architecture record; target state vs current state explicitly separated

## 1. System architecture — current state (discovered)

| Area | Implementation discovered |
|---|---|
| Runtime | Node.js 22 ESM, package `padimi-local-bridge` v0.2.0 |
| Frontend | React 18 + Vite 5 SPA in `/Users/mac/PadiMi-Bridge/web` — one URL, password login, role/org context switching |
| Backend API | `web/api/server.mjs` — HTTP JSON API on `127.0.0.1:4000`, bearer-token auth, server-side permission checks |
| Auth layer | `web/api/auth.mjs` — users, memberships, role permissions, sessions, admin operation log, subscriptions |
| Persistence | SQLite `database.sqlite` (27 non-internal tables), WAL mode; `impl/database/database.mjs` |
| Bridge | `bridge/main.mjs`, `agent-manager.mjs`, `server.mjs` — MCP stdio + read-only health server on `127.0.0.1:8765` |
| Integration | `impl/integration/integration-framework.mjs`, `api-gateway.mjs` — connectors, instances, webhooks, executions, audit |
| Workflow | `impl/workflow/workflow-engine.mjs` |
| AI | `agent-architecture.mjs`, provider management, tool execution, business templates, coordination, supervision, anomaly detection |
| Security | `security-framework.mjs`, `security-enforcement.mjs` |
| Tests | `test/*.test.mjs` — 32 tests (access-control, auth, approval, bridge) |

## 2. Target platform layers

1. **Presentation layer** — User application and Admin application (separate audiences).
2. **API/contract layer** — versioned REST/GraphQL contracts generated from one schema.
3. **Application services layer** — use-case orchestration per domain.
4. **Domain layer** — business rules and invariants, independent of I/O.
5. **Shared services** — identity, authorisation, tenancy, audit, notifications, AI gateway, integration gateway, workflow engine.
6. **Data layer** — tenant-scoped repositories, migrations, backups.
7. **Infrastructure layer** — containers, observability, secrets, deployment.

## 3. Domain boundaries

Domains 1–20 in `PADIMI_MASTER_PLAN.md` are bounded contexts. Each owns its data and exposes contracts; cross-domain access requires an explicit, audited path. No domain may read another tenant's data directly.

## 4. Shared services

- **Identity & Access** — authentication, sessions, users, memberships, roles, permissions.
- **Tenancy** — tenant resolution and server-side scoping on every request.
- **Audit** — append-only operation log.
- **AI Gateway** — model-independent provider routing, approval enforcement.
- **Integration Gateway** — connectors, credentials vault, webhooks, retries.
- **Workflow Engine** — definitions, execution, recovery.
- **Notification** — channel abstraction (future).
- **Configuration** — environment separation (development/staging/production configs exist).

## 5. Data relationships

- `tenants` is the root business environment.
- `subsidiaries`, `brands`, `branches`, `employees`, `roles`, `permissions`, `agents`, `connectors`, `pilot_configurations` are tenant-scoped.
- `access_users` is platform-wide; `access_memberships` links a user to a tenant with a role.
- `role_permissions` defines capability sets; `admin_operation_log` is append-only.
- `platform_subscriptions` links commercial plans to tenants.
- Tenant isolation is enforced in SQL scoping, not just UI.

## 6. Integration architecture

REST APIs, GraphQL APIs, OAuth, API keys, webhooks, event-driven workflows and third-party connectors are supported through the integration framework. Connection registry and execution history persist in SQLite. Live external connectivity remains unverified; no claim of universal compatibility is made.

## 7. AI architecture

Providers are pluggable behind an internal contract. Agents operate with tenant-scoped permissions, tool classifications (read/write/admin), approval gates, execution limits, coordination and supervision. AI output is data, never authority. Actions are logged for explainability.

## 8. Scalability requirements

- Horizontal stateless API services; tenant-scoped queries with indexes.
- Replace SQLite with a managed relational store before multi-node production scale (decision pending owner approval).
- Queue-based workflow and integration execution.
- Observability: metrics, traces, structured logs, alerting.
- Cost controls: model routing, caching, spend limits.

## 9. Known architecture discrepancies

- Approved architecture specifies User at `localhost:2700` and Admin at `localhost:6660` (SYSTEM-ARCHITECTURE.md §1.1); current implementation runs a single SPA at `localhost:5173` with API at `localhost:4000`.
- Implementation directory is not under Git; authoritative repo contains documentation only.

These are recorded in `PADIMI_RISK_AND_DEFECT_REGISTER.md` and require owner decision.
