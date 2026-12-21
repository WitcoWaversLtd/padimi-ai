# PADIMI SECURITY AND PRIVACY

Version: 1.0
Date: 2026-12-21
Status: Authoritative security baseline

## 1. Tenant isolation

- `tenants` is the root boundary; all business data tables carry `tenant_id`.
- API enforces tenant scoping via `access_memberships` and `X-PadiMi-Tenant` context.
- Cross-tenant access returns HTTP 403; tests cover business admin, employee and multi-org users.
- No UI-only isolation is trusted.

## 2. Authentication

- Username/password login; passwords stored as scrypt hashes with per-user salts.
- Server-side sessions with SHA-256 token hashes; bearer tokens in API.
- No plaintext credentials in the database.
- Demo credentials exist for local development only and must be removed before production.

## 3. Authorisation

- Three scopes: Platform Admin, Business Admin, employee (plus manager).
- `permissionsFor`, `can`, `accessibleTenants` in `web/api/auth.mjs` resolve authority server-side.
- Platform privileges are never derived from a Business Admin role.
- Every admin write endpoint checks permission before execution.

## 4. Encryption and secrets

- Credentials redacted in Bridge output via `redact()` patterns.
- Tunnel profile references keys as files with restricted mode.
- No secrets committed; secret scanning required before version control.

## 5. Audit logging

- `admin_operation_log` records actor, scope, tenant, operation, target, result, details, timestamp.
- `audit_logs` records business events.
- `integration_audit_events` and `integration_executions` record integration activity.
- Logs are append-only through the UI.

## 6. AI permissions

- Tool classifications read/write/admin.
- Approval required for admin-class operations.
- Execution limits and rate limits exist.
- L1–L4 autonomy model is an approved architecture requirement; dedicated conformance tests are still missing (R-007).

## 7. Data governance

- All consequential data is tenant-scoped.
- Consolidated cross-tenant intelligence requires explicit authorisation and audit (domain 3 — not implemented).
- Backups and restore scripts exist; scheduled verification missing (R-011).

## 8. Privacy and retention

- Employee and customer records must be access-controlled by role.
- Retention policy not yet defined; required before production.
- No personal data should be exposed in logs or reports beyond authorised scope.

## 9. Compliance roadmap

1. Define data classification and retention policy.
2. Complete Codex security audit of auth and tenant isolation.
3. Add AI permission conformance tests.
4. Establish breach/incident procedure and audit export.
5. Owner approval before any production or regulated data use.
