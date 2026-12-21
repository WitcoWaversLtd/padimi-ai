# PADI MI — PHASE 1 TECHNICAL SPECIFICATION

Version: 1.2 (final correction pass for final owner review; ready for focused final verification audit)
Status: **CORRECTED SPECIFICATION — NOT AN IMPLEMENTATION AUTHORISATION**
Owner: Witco Wavers Ltd
Repository: `WitcoWaversLtd/padimi-ai`
Source of truth: `AGENTS.md`, `README.md`, `docs/PROJECT-CHARTER.md`, `docs/architecture/SYSTEM-ARCHITECTURE.md` v0.3
Review inputs: `docs/development/PHASE-1-INDEPENDENT-AUDIT.md`, findings AUDIT-01–AUDIT-30; `docs/development/PHASE-1-SECOND-INDEPENDENT-AUDIT.md`, findings N-01–N-14. Disposition of the original findings is in §23; disposition of N-01–N-14 and the v1.2 change record are in §25.
Approval context: conditional approval of architecture v0.3 as **architectural direction** is recorded in architecture §37. That approval explicitly does not authorise Phase 1 implementation, approve individual technologies, resolve outstanding decisions, or permit production Ona access.
Phase scope: `docs/PROJECT-CHARTER.md` §13 Phase 1 — core platform, identity and multi-business foundation.

---

## 0. How to read this specification

This document defines **what Phase 1 must build, how it should be structured, and what evidence must exist before it can be accepted**. It is not code, not a migration, not a deployment and not a test result.

Status labels:

| Label | Meaning |
|---|---|
| **[CONFIRMED]** | Business or product requirement already approved by the owner or governing documents. Not open to reinterpretation. |
| **[APPROVED]** | Engineering direction explicitly approved by the owner. Approval of a direction is not authorisation to implement code. |
| **[RECOMMENDED]** | Technical recommendation. Not approved until the owner accepts the corresponding decision in §15. |
| **[DECISION REQUIRED]** | Must be decided by the owner before the affected stage can proceed. |
| **[IMPLEMENTATION GATE]** | Work cannot proceed until the stated evidence or decision exists. |
| **[OUT OF SCOPE]** | Not part of Phase 1. |

Important: a technology appearing in the approved architecture as **[PROPOSED]** remains unapproved here. Architecture approval covers direction, not stack selection or provider choice.

Traceability: section references such as `arch §7.7` refer to `docs/architecture/SYSTEM-ARCHITECTURE.md` v0.3. Charter references refer to `docs/PROJECT-CHARTER.md`.

Engineering-target note: §17–§22 define mandatory engineering principles — modular code organisation (Option C is **approved** as the organisation direction, §17.0), a long-term capacity objective of 100 million registered users, controlled execution, performance budgets, staged load/stress testing, and cost/capacity management. Except for the approved Option C direction, these are **design targets and test specifications**, not demonstrated capability. No performance budget, capacity scenario or load-test result in this document has been measured or verified.

Correction-pass note: the 30 findings in `PHASE-1-INDEPENDENT-AUDIT.md` and the 14 findings N-01–N-14 in `PHASE-1-SECOND-INDEPENDENT-AUDIT.md` were reviewed and corrections applied in v1.2. A wording correction is recorded as "corrected in specification"; it is **not** a resolution of a security or performance requirement. Decisions added as **[DECISION REQUIRED]** have not been made by the author, and every control still requires implementation evidence. §23 records the disposition of AUDIT-01–AUDIT-30; §24 records the final consistency review; §25 records the v1.2 change record and N-01–N-14 disposition.

---

## 1. Phase 1 objectives and boundaries

### 1.1 Primary objective **[CONFIRMED scope]**

Deliver the **secure foundation** on which every later phase depends:

1. a business environment registry and provisioning path;
2. server-side business (tenant) identification, selection and isolation;
3. identity, authentication, session and token handling with User/Admin separation;
4. role-based and attribute-based permission enforcement for L1–L4 actions;
5. a tenant-safe PostgreSQL data foundation with RLS, FORCE RLS, `USING`/`WITH CHECK`, transaction-scoped context and fail-closed behaviour;
6. an append-only audit foundation;
7. the responsive User application shell with mandatory installable PWA behaviour;
8. the separate desktop-first Admin application shell;
9. a shared design system using the approved palette;
10. API contracts, middleware, validation, error handling, rate limiting and documentation;
11. local, staging and production environment definitions;
12. an executed security test suite for the Phase 1 controls (§12).

Phase 1 is the first phase in which executable security tests are required (arch §34). No security control may be called verified until its arch §34-equivalent test has been executed and evidence retained.

### 1.2 Explicit deliverables

| Area | Phase 1 delivers |
|---|---|
| Business foundation | `business_environment` registry, membership records, business selection and switching, business status lifecycle |
| Identity | OIDC login/logout, separate audiences, MFA policy for privileged roles, session and token handling, revocation record and denylist, account suspension |
| Authorisation | Role/grant store, policy engine, L1–L4 checks, two-person approval for sensitive admin changes, break-glass with expiry |
| Data | Initial schema, tenant ownership columns, RLS policies, FORCE RLS, database roles, transaction-scoped context wrapper, versioned migration process, backup/restore procedure |
| Frontend | User app shell at `localhost:2700` (desktop/tablet/PWA), Admin app shell at `localhost:6660`, design tokens, offline shell rules |
| API | `/v1` REST surface, OpenAPI contract, generated types, validation, error envelope, correlation IDs, rate limiting, audit events |
| Testing | Automated unit, integration, permission, isolation, security and PWA tests with pass/fail criteria; baseline performance and dependency-failure tests (§21) |
| Engineering standards | Module boundary rules, layering rules, automated complexity/cycle checks, performance budgets and controlled-execution limits (§17, §19, §20) |
| Documentation | Phase 1 completion record, security review record, decision record, capacity and cost model (§18, §22) |

### 1.3 Explicit non-deliverables **[OUT OF SCOPE]**

Phase 1 does **not** deliver:

- CRM, contacts, deals, cases or customer data features (Phase 2);
- AI orchestration, agents, model gateway, RAG, embeddings or tool permits (Phase 3);
- WhatsApp, SMS, email, web chat, voice, telephony or notification integrations (Phases 4–5);
- workflow definitions, long-running jobs or Temporal (Phase 6);
- financial records, read models, refunds, payouts or any live transaction (Phase 7; arch §17.1);
- analytics, group aggregation functions or executive consolidated reports (Phase 8);
- Ona onboarding, Ona data import or any production connection (Phase 9; arch §1.2);
- a native mobile application (optional, later; arch §15.1);
- production deployment, external provider contracts or live financial operations;
- any claim or evidence that the platform supports 100 million users, or any capacity test at that scale (§18, §21);
- multi-region deployment, database sharding or a dedicated distributed broker before measured demand justifies them (§18);
- any change to `AGENTS.md`, `README.md`, `docs/PROJECT-CHARTER.md` or the approved architecture document.

### 1.4 Phase 1 exit statement

Phase 1 is complete only when: all Stage 1–10 acceptance criteria in §13 are met; the tests in §12 are executed and pass; the security review is recorded; outstanding owner decisions that block the affected stages are resolved; and the owner accepts the Phase 1 completion record. Documentation alone does not satisfy any gate.

---

## 2. System architecture

### 2.1 Module responsibilities **[RECOMMENDED structure]**

A pnpm TypeScript workspace is recommended, matching the structure described in arch §5.1. No structure is approved until §15 is decided.

```
apps/user-web          User application :2700 (desktop/tablet/installable PWA)
apps/admin-web         Admin application :6660 (desktop-first, separate audience)
packages/design-system tokens, primitives, layout, accessibility behaviour
packages/pwa           manifest, service worker, update strategy
packages/api-client    generated from OpenAPI
packages/shared-types  shared domain and contract types
packages/config        environment configuration schema
services/api           backend modular monolith
tests/                 unit, integration, security, PWA and isolation suites
infra/                 infrastructure as code (decision required)
docs/development/      phase specifications and completion records
```

Backend modules for Phase 1:

| Module | Responsibility | Does not do |
|---|---|---|
| `identity` | OIDC integration, subject linking, session lifecycle, MFA policy, revocation | Issue application grants |
| `tenancy` | Business registry, membership, business selection, tenant context | Decide permissions; read business data directly |
| `policy` | Role/grant store, RBAC/ABAC, L1–L4 evaluation, approval state | Modify its own grants; cross business implicitly |
| `audit` | Sole route for append-only event writing: accepts tenant and platform events, selects the correct writer role and table, confirms the write and emits failure alerts | Store secrets or raw sensitive payloads; allow callers to write audit tables directly; silently drop an audit event |
| `platform-admin` | Admin-facing use cases: register business, manage users/memberships/grants, view audit | Access tenant business records by default |
| `api` | HTTP transport, middleware, validation, error envelope, OpenAPI | Contain business rules |
| `persistence` | Repository/unit-of-work, `SET LOCAL`, RLS-safe connections | Allow ad hoc tenant-context setting |
| `bootstrap` | Local seed of synthetic businesses/users only | Seed Ona or production data |
| `jobs` | Bounded worker execution, priority classes, retries with backoff/jitter, dead-letter handling, signed payload verification and idempotency (arch §16.4) | Execute unbounded work; inherit authority from enqueue time; bypass tenant context |

Tooling choice (pnpm workspace, dependency-cycle detection, boundary linting, Terraform and GitHub Actions) is **[RECOMMENDED]** and remains subject to **P1-D25** (§15). No tool is approved by its appearance here.

### 2.2 Phase 1 component diagram

```mermaid
graph TB
    subgraph Clients["Client tier"]
        UWEB["User app :2700<br/>desktop + tablet + PWA"]
        AWEB["Admin app :6660<br/>desktop-first"]
    end

    subgraph Edge["Edge / transport"]
        GW["API gateway / reverse proxy<br/>TLS, issuer + audience validation,<br/>coarse pre-auth limit only,<br/>correlation ID"]
    end

    subgraph Backend["Backend modular monolith"]
        ID["identity<br/>OIDC, sessions, MFA, revocation"]
        TEN["tenancy<br/>business registry, membership,<br/>tenant context"]
        POL["policy<br/>RBAC/ABAC, L1-L4, grants"]
        ADM["platform-admin<br/>registration, user/grant admin"]
        AUD["audit<br/>sole append-only writer"]
        QUOTA["post-auth quotas<br/>subject + business + client"]
        JOBS["jobs<br/>bounded workers + priority + DLQ"]
        REPO["persistence<br/>unit-of-work + SET LOCAL"]
    end

    subgraph Data["Data tier"]
        PG[("PostgreSQL<br/>FORCE RLS, USING + WITH CHECK")]
        REDIS[("Redis<br/>revocation denylist,<br/>rate limits, idempotency")]
        IDP["IdP<br/>authentication authority<br/>(product decision required)"]
    end

    UWEB --> GW
    AWEB --> GW
    GW --> ID
    GW --> TEN
    GW --> QUOTA
    QUOTA --> POL
    GW --> ADM
    GW --> AUD
    ID --> IDP
    ID --> REDIS
    TEN --> REPO
    ADM --> REPO
    POL --> REPO
    AUD --> PG
    JOBS --> REPO
    JOBS --> REDIS
    REPO --> PG
```

**Diagram note (v1.2):** the gateway performs only coarse pre-authentication rate limiting (N-11). Authoritative per-user, per-business and per-client quotas are applied after authentication and tenant resolution by the `QUOTA` component (§9.2). The gateway **never writes audit tables directly**; it hands audit events to the `audit` module, which is the sole writer (N-01).

### 2.3 Request flow **[RECOMMENDED]**

Every request follows the same order. No component may skip a step.

```mermaid
sequenceDiagram
    participant C as Client (User, Admin or PWA)
    participant G as Gateway / middleware
    participant I as Identity
    participant T as Tenant resolver
    participant P as Policy engine
    participant D as Domain use case
    participant R as Unit-of-work repository
    participant AU as Audit module (sole writer)
    participant DB as PostgreSQL RLS

    C->>G: Request + bearer token (+ requested business)
    G->>G: Verify signature, issuer, audience, expiry, client
    G->>I: Check session and denylist
    I-->>G: Active / revoked
    G->>T: Resolve business from validated membership
    T-->>G: TenantContext or 403 fail closed
    G->>P: Evaluate action, resource, level, current grants
    P-->>G: Permit / deny + audit event for module
    G->>D: Execute use case
    D->>R: Tenant-scoped repository call
    R->>DB: BEGIN; SET LOCAL; query; COMMIT
    DB-->>R: Rows under RLS
    R-->>D: Result
    D-->>C: Response + correlation ID
    G->>AU: Audit event (tenant or platform class)
    AU->>AU: Select writer role + table by class
    AU->>DB: INSERT via tenant_audit_writer / platform_audit_writer
    DB-->>AU: Write confirmed
    AU-->>G: Audit acknowledged
```

**Audit-writing authority (N-01):** all consequential events are routed to the `audit` module. The module decides whether an event is tenant-scoped (`tenant_audit_event`, `tenant_audit_writer`) or platform-scoped (`platform_audit_event`, `platform_audit_writer`) and sets the correct transaction context before INSERT. Neither the gateway nor any domain module receives INSERT privilege on audit tables. Database-level revocation of UPDATE and DELETE remains in force (§5.2, §5.4).

**Failure behaviour:** an audit event is never silently omitted. If the audit module cannot write, the triggering business action is denied or held and rolled back rather than committed without its audit record; a failed-audit alert is raised and the event is dead-lettered for controlled replay. Evidence retained: event correlation ID, writer role used, write confirmation, and any dead-letter/alert record. A test for this behaviour is specified in §12.12.

### 2.4 API boundaries

Phase 1 exposes only foundation endpoints. Proposed groups:

| Group | Examples | Access |
|---|---|---|
| Authentication | `/v1/auth/login/callback`, `/v1/auth/logout`, `/v1/me`, `/v1/me/sessions` | Authenticated; audience-specific |
| Business context | `/v1/businesses` (memberships), `/v1/me/business` (selection/switch) | Authenticated; membership-scoped |
| Admin | `/v1/admin/businesses`, `/v1/admin/subjects`, `/v1/admin/memberships`, `/v1/admin/grants`, `/v1/admin/audit` | `platform-admin` audience + admin grant + step-up |
| Policy | internal only — no public policy mutation endpoint | Internal |
| Health | `/v1/health/live`, `/v1/health/ready` | Unauthenticated, minimal data |

No Phase 1 endpoint exposes CRM, AI, finance, messaging or group aggregate data.

---

## 3. Multi-business foundation

### 3.1 Business registration and provisioning **[CONFIRMED concept; RECOMMENDED mechanics]**

A `business_environment` is a first-class group-level record (arch §7.1). Ona is one environment among many and is not the parent business.

Registration is an Admin use case, not a self-service endpoint. Each registration must produce, in one reviewed operation:

1. a unique immutable `business_id` (UUID recommended);
2. a stable slug and display name;
3. status (`provisioning`, `active`, `suspended`, `decommissioned`);
4. a schema-owner-equivalent RLS configuration for every tenant table;
5. an initial `business_admin` grant bound to a named subject;
6. an audit event recording requester, approver and timestamp;
7. default workflow/finance/reporting placeholders reserved for later phases — no data is created.

**[IMPLEMENTATION GATE]** no business may be registered until the RLS provisioning procedure has passed the tests in §12.3 and §12.5.

**Provisioning order (AUDIT-16):** the subject must exist in the IdP and be linked to an application `subject_id` **before** the initial `business_admin` grant is created. The required sequence is: (1) IdP creates the administrator identity; (2) the application links/verifies the `subject_id` via the IdP callback; (3) business registration creates the `business_environment`; (4) membership and the initial `business_admin` grant are bound to the already-linked subject; (5) audit records requester and approver. A grant must never be created for a subject that has not been linked. Whether users may self-register remains **[DECISION REQUIRED — P1-D08]**; this specification does not decide it. **Stage assignment (N-05): P1-D08 blocks Stage 3**, where identity and subject linking are implemented; Stage 4 therefore begins only after the registration model is settled.

### 3.2 Business identification

`business_id` is server-generated, immutable and never accepted from a client as authority. Client input is a *request* for a business, validated against active membership on every request (arch §7.5).

### 3.3 Tenant isolation

Isolation is enforced at four layers (arch §7.2, §7.7):

- application: tenant resolver validates membership and fails closed with 403 + audit;
- policy: RBAC/ABAC and L1–L4 evaluated before any use case;
- database: every tenant table has `business_id`, `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, and explicit `USING` and `WITH CHECK` policies;
- process: any future worker re-establishes context from a validated, signed payload (arch §16.4).

No table is owned by the application runtime role. No runtime role has `BYPASSRLS` or `SUPERUSER`.

### 3.4 Business membership

`membership` binds `subject_id` to `business_id` with status and role references. Membership is:

- created only through the Admin workflow with two-person approval for privileged roles;
- checked on every request, not cached in the client as authority;
- removable, with immediate effect bounded by the revocation decision in §15;
- audited for creation, change and removal.

Group-level membership is a separate concept and does not grant access to any business by default.

### 3.5 Business switching

Recommended transport **[DECISION REQUIRED — arch D-021]**: authenticated session claim plus explicit `X-Business-Id` header. Alternatives: subdomain or path. Requirements regardless of choice:

- switching is a conscious user action;
- the new business is validated against membership before context changes;
- the switch is audited as `tenant_switch`;
- client caches belonging to the previous business are cleared, including PWA offline stores (arch §5.7);
- a failed switch leaves the previous context intact and denies the request.

### 3.6 Group-level access and cross-business restrictions

Phase 1 models group identity and a reserved `group:aggregate` grant type but **does not implement aggregation functions** (Phase 8). Rules:

- a group role never grants tenant data access by default;
- no cross-business query path exists in Phase 1;
- cross-business reporting is forbidden, not merely hidden in the UI;
- the restricted `aggregation_role` and `SECURITY DEFINER` function pattern (arch §7.4, §7.9) are reserved but not created;
- every attempt at cross-business access is denied and audited.

### 3.7 Server-side authorisation

All authority is resolved server-side. Client route guards are authentication checks only. AI agents do not exist in Phase 1; the policy model they will use is established now (§10).

---

## 4. Identity and access management

### 4.1 Registration and authentication

- IdP is the **authentication authority**; the application grant store is the **authorisation authority** (arch §8.5). This separation is **[CONFIRMED direction]**.
- OIDC/OAuth2 with PKCE for both SPAs and the PWA is **[RECOMMENDED]**.
- User provisioning is Admin-initiated in Phase 1; self-registration is **[DECISION REQUIRED]** (P1-D08).
- Login: redirect to IdP, callback validates `state`, PKCE verifier, signature, issuer, audience and expiry; application creates or links a stable `subject_id` record and mirrors non-authoritative group hints.
- Logout: session deactivation, denylist entry, token revocation, PWA offline-store clearing (arch §5.7, §8.8).
- Password recovery is delegated to the IdP; the application never stores recovery answers.

**IdP webhook verification (AUDIT-17; carries forward arch §8.9):** Stage 3's "IdP webhook verification" deliverable must include all of the following, not merely endpoint availability:
- signature verification against the IdP's published signing key and documented algorithm; invalid signatures return 401 and are audited;
- replay protection using unique event IDs with idempotent consumption — redelivery is a no-op, not a second sync;
- timestamp validation within an approved clock-skew window, with the event timestamp recorded;
- event authenticity: issuer, event type, tenant/group mapping and payload schema validated; unknown types ignored and audited;
- failure handling: invalid, stale or unverifiable events rejected, dead-lettered and alerted, with no partial application;
- scope of effect: a verified webhook may update mirrored subject/group hints only. It **cannot** create or widen application permission grants (§4.4); authentication remains in the IdP and authorization in the application.
Test coverage: §12.7 and arch §34.7.

### 4.2 Login, logout and sessions

| Control | Phase 1 requirement |
|---|---|
| Access tokens | Short-lived, exact lifetime **[DECISION REQUIRED]**; carried as bearer JWTs |
| Refresh | Rotating refresh tokens with replay detection |
| Session record | Stable session ID, subject, client audience, issued time, expiry, status |
| Denylist | Redis-backed, keyed by subject/session/jTI; revocation service unavailable fails closed for privileged actions (arch §8.8) |
| Client audiences | `app-user`, `platform-admin`, `native-mobile` reserved; Admin token must not be accepted on User endpoints (arch §6.6) |
| Session invalidation | Logout, privilege change, suspected compromise, membership removal and admin offboarding |

**Durable revocation state (AUDIT-03; preserves arch §8.8):** Redis is an **acceleration layer, not the source of truth**. The authoritative revocation state is persistent, held in `revocation_event` records (§5.2) together with session and grant versions. Requirements:
- revocation writes the authoritative record first, then the Redis denylist; the denylist can be rebuilt from durable state;
- each session and grant carries a version; privileged actions re-check the current version against authoritative state, so a stale token cannot supply current authority;
- **Redis-loss recovery:** on cache loss or restart, the denylist is reconstructed from `revocation_event` and current grant versions before privileged traffic resumes; if reconstruction cannot be completed, privileged actions **fail closed** (503) and L1 reads follow the documented degraded-mode policy (arch §8.8);
- **Cache reconstruction has an authoritative source (N-03):** caches hold derived data only and are **never** the authority for business permissions or tenant identity. API response cache entries are rebuilt from the authoritative server-side data sources — `grant`, `membership`, `policy_version` and the relevant domain records — only after current authorisation and tenant context are re-established. Idempotency state is rebuilt from the durable `idempotency_record` table (§5.2), not from Redis. Redis rate-limit counters are not authoritative: after cache loss they reset to configured values, and privileged actions fail closed until current grants and quotas are revalidated; rate-limit values remain **[DECISION REQUIRED — P1-D19]**. If any authoritative source or required context is unavailable, reconstruction does not proceed and the affected actions are denied (503) with an alert;
- **Revocation tests must survive Redis loss:** §12.7 includes a case where Redis is flushed and revoked principals must still be denied, and recovery must not silently re-authorise any session.
Exact token lifetime and propagation ceiling remain **[DECISION REQUIRED — P1-D07]**; instantaneous revocation is not claimed.

### 4.3 MFA and step-up

- MFA is required for Admin and all privileged roles **[RECOMMENDED; policy decision required]**.
- Step-up authentication is required before role/grant changes, business suspension, break-glass activation and audit export.
- PWA step-up uses online re-authentication; offline step-up is impossible (arch §5.7).
- Exact MFA factors and step-up frequency are **[DECISION REQUIRED]**.

### 4.4 Roles and permissions

Role→permission matrix **[RECOMMENDED; P1-D10 and P1-D11 remain DECISION REQUIRED]**. Every role is mapped explicitly to the approved L1–L4 model (arch §8.2). The ambiguous label "Administrative" is removed; no authority exists outside L1–L4.

| Role | Maximum authority | Allowed scopes | Prohibited scopes | Granting restrictions / inheritance | Approval requirement |
|---|---|---|---|---|---|
| `platform_admin` | L3 on platform configuration; L1 on platform metadata | Platform: business registry, subjects, roles, grants, audit reading | Tenant business records by default; L4; `group:aggregate` without explicit grant | May grant platform roles up to L3 only; cannot grant L4 or `group:*`; cannot grant above own level; no inheritance | Two-person approval for role/grant changes and break-glass |
| `auditor` | L1 on audit only | Platform and tenant audit *reading* where explicitly granted | Any write, any grant change, any tenant business data outside audit | Cannot grant any permission | None for reads; access itself is an explicit grant |
| `business_admin` | L3 **within one business** | Own business: memberships, business-local roles up to L2, business settings | Platform roles, group roles, `group:aggregate`, any other business, L4 | May grant business-local roles **up to L2 only**; cannot grant L3, platform-level or group-level authority; cannot grant above own level; no inheritance | Two-person approval for L3 actions and any grant change |
| `business_user` | L2 within one business | Own business: routine L2 operations per permit | Granting any permission; L3/L4; other businesses | No granting authority | L2 operations are pre-approved; no case-by-case approval |
| `business_viewer` | L1 within one business | Own business read-only | Any write; granting; other businesses | No granting authority | None |
| `group_executive` | Reserved — no Phase 1 authority | None in Phase 1 | All tenant data; `group:aggregate` is reserved and **not exercisable** in Phase 1 | Cannot grant; the grant type is reserved for future explicit owner approval | Not applicable in Phase 1 |

Rules **[RECOMMENDED requirements]**: no business administrator may grant platform-level, group-level or permissions above their own authority; L3 grants and sensitive changes require two-person approval with distinct principals (§4.4, arch §8.6); `group:aggregate` is reserved for explicitly authorised group-level access in Phase 8 and cannot be created in Phase 1; self-modification of permissions is L4 and denied. Permissions are stored in the application grant store, versioned, and fetched current on every privileged action (arch §8.1, §8.5). Token role claims are informational only.

The catalogue and matrix are **[DECISION REQUIRED]** under P1-D10; the approver rule is **[DECISION REQUIRED]** under P1-D11. Nothing here is approved by appearing in this table.

### 4.5 Admin access separation

Opening the Admin application never grants privilege. Admin access requires: platform-admin audience token, active admin grant, MFA, and step-up for sensitive changes. Admin actions never unlock tenant business records by default (arch §4.5, §8.6).

### 4.6 Revocation and suspension

The v0.3 revocation contract (arch §8.8) is carried forward without strengthening claims:

- revocation means current authorization decisions deny; already-issued tokens are not instantaneously recalled;
- maximum propagation time is **[DECISION REQUIRED]** and must be measured (§12.7);
- denylist unavailable fails closed for privileged actions;
- queued work revalidates grants at execution (arch §16.4);
- account suspension deactivates sessions and increments grant version;
- no instantaneous guarantee is claimed.

---

## 5. Database foundation

### 5.1 Engine and strategy **[RECOMMENDED; physical isolation DECISION REQUIRED]**

PostgreSQL is recommended for ACID, RLS, JSONB and PITR (arch §9.1). Shared schema with `business_id` + RLS is the recommended default; physical isolation for any business (e.g., Wavers Capital) remains **[DECISION REQUIRED — arch D-039]** and must be decided before Stage 2 if required from inception.

### 5.2 Proposed initial schema (documentation only — not executable)

| Table | Owner | Tenant-scoped? | Purpose |
|---|---|---|---|
| `business_environment` | schema_owner | No (group registry) | Business identity, slug, status, config |
| `subject` | schema_owner | No | Stable IdP subject reference and profile link |
| `membership` | schema_owner | Yes | Subject-to-business binding, status, role reference |
| `role_definition` | schema_owner | No (group-level catalogue) | Role names, default levels, descriptions |
| `grant` | schema_owner | Yes for business grants; no for platform grants | Versioned role/permission assignments |
| `session_record` | schema_owner | No | Session lifecycle, audience, expiry, status, session version |
| `revocation_event` | schema_owner | No (carries optional `business_id`) | **Authoritative** durable revocation state: subject, session/jTI, grant version, reason, timestamp (AUDIT-03) |
| `tenant_audit_event` | schema_owner | **Yes** | Append-only tenant audit; `business_id`, FORCE RLS, `USING`/`WITH CHECK` (AUDIT-01) |
| `platform_audit_event` | schema_owner | **No** | Append-only platform/group audit (grants, break-glass, admin sessions); restricted reader role; no `business_id` |
| `policy_version` | schema_owner | No | Version marker for policy and prompt cache keys |
| `job_outbox` | schema_owner | Yes | Signed foundation events/jobs; transport subject to **P1-D15** (AUDIT-09) — no assumption that a broker is or is not required |
| `idempotency_record` | schema_owner | Yes | Durable idempotency key, actor, business, operation, outcome and timestamp; authoritative source for duplicate suppression after Redis loss (N-03) |

Every tenant-scoped table includes `business_id`, `created_by`, `created_at`, `updated_at` and `source_system`. The mixed `audit_event` model is removed: tenant and platform audit are **separate** models, preserving architecture §7.7 ("group-level audit rows have a separate model").

```mermaid
erDiagram
    BUSINESS_ENVIRONMENT ||--o{ MEMBERSHIP : has
    SUBJECT ||--o{ MEMBERSHIP : holds
    ROLE_DEFINITION ||--o{ GRANT : defines
    BUSINESS_ENVIRONMENT ||--o{ GRANT : scoped_by
    SUBJECT ||--o{ GRANT : receives
    SUBJECT ||--o{ REVOCATION_EVENT : revokes
    MEMBERSHIP ||--o{ TENANT_AUDIT_EVENT : produces
    SUBJECT ||--o{ PLATFORM_AUDIT_EVENT : produces
```

Audit storage and access **[RECOMMENDED; P1-D26 DECISION REQUIRED]**:

- `tenant_audit_event`: tenant-scoped, `business_id` mandatory, `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`, explicit `USING` and `WITH CHECK`; queried only through a tenant context.
- `platform_audit_event`: platform-scoped, no `business_id`, **not** subject to tenant RLS; readable only by a dedicated `audit_reader` role (auditor or designated reviewer). A tenant-scoped user cannot read it.
- Separate writing roles: `tenant_audit_writer` has INSERT on `tenant_audit_event` only; `platform_audit_writer` has INSERT on `platform_audit_event` only.
- **Database-level append-only enforcement:** neither audit role has UPDATE or DELETE on audit tables; those privileges are revoked at the database level, not merely omitted from application code. It is acceptable for a privileged operator to attempt UPDATE/DELETE only if the database rejects it.
- **No generic `BYPASSRLS` role** is used for audit access, and no application or aggregation runtime role holds `BYPASSRLS` (arch §7.7).
- **Single writing route:** all audit events pass through the `audit` module (§2.1, §2.3). No other module, including the gateway, holds INSERT privilege on audit tables. Failure to write an audit record denies or holds the triggering action; no event is silently omitted. Evidence: correlation ID, writer role, confirmation, dead-letter and alert records (§12.12).
- Retention and legal hold follow §5.6; immutable object storage is the long-term copy, not the queryable source.
- The concrete separation model is **[DECISION REQUIRED — P1-D26]**; the recommended option above is not approved.

### 5.3 Row-Level Security requirements **[RECOMMENDED requirements; not configured]**

For every tenant table:

- `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`;
- table owner is a non-login `schema_owner` role, not the application role;
- application runtime, reporting and worker roles have no `BYPASSRLS`, `SUPERUSER` or membership in a bypassing role;
- `USING (business_id = current_setting('app.business_id', true)::uuid)` for reads;
- explicit `WITH CHECK` with the same predicate for INSERT/UPDATE; `ALL` policies state both clauses;
- missing, empty or malformed context yields zero rows and no writes;
- `SET LOCAL` (`set_config(..., true)`) inside the repository unit-of-work; connection returned to pool only after `COMMIT`/`ROLLBACK`;
- identical rules on replicas, pgvector tables (when introduced) and tenant audit rows (arch §7.7);
- `SECURITY DEFINER` functions, if any, pin `search_path`, validate parameters and are executable only by the intended role.
- **Tenant audit** (`tenant_audit_event`) follows every rule above, including FORCE RLS, `USING` and `WITH CHECK`. **Platform audit** (`platform_audit_event`) is a separate non-tenant table with a restricted reader role; it must not be "fixed" by giving any role `BYPASSRLS` (AUDIT-01).
- **Revocation state** (`revocation_event`) is authoritative and durable; RLS does not hide revocation records from the policy information point, but access is limited to the identity/policy runtime and audit reader roles (AUDIT-03).

```mermaid
graph LR
    REQ["Request + validated business"] --> UOW["Repository unit-of-work"]
    UOW --> BEGIN["BEGIN"]
    BEGIN --> SET["SET LOCAL app.business_id"]
    SET --> Q1["SELECT (USING)"]
    SET --> Q2["INSERT / UPDATE (WITH CHECK)"]
    Q1 --> END["COMMIT / ROLLBACK"]
    Q2 --> END
    END --> POOL["Pooled connection reused<br/>local context discarded"]
    MISS["Missing / invalid context"] --> DENY["Zero rows + no writes + audit"]
```

### 5.4 Database roles and privileges **[RECOMMENDED]**

| Role | Privileges | Restrictions |
|---|---|---|
| `schema_owner` | Owns schema objects; no login | Migrations only via controlled pipeline |
| `app_runtime` | DML on tenant tables via RLS | No `BYPASSRLS`; no DDL; no session-level `SET` for tenant context |
| `migration_runner` | DDL during approved migration window | Not used by application; audited |
| `reporting_readonly` | SELECT under RLS | No cross-tenant path; no direct table grants outside RLS |
| `aggregation_execute` | Reserved, no Phase 1 use | Execute-only on future definer functions; no table access |
| `tenant_audit_writer` | INSERT on `tenant_audit_event` only | No SELECT, UPDATE or DELETE; sets tenant context |
| `platform_audit_writer` | INSERT on `platform_audit_event` only | No SELECT, UPDATE or DELETE; no tenant table access |
| `audit_reader` | SELECT on `platform_audit_event`; SELECT on `tenant_audit_event` only under an explicit, validated tenant context (RLS) | No writes; no grant changes; access itself logged |
| `identity_runtime` | Read/write `revocation_event`, `session_record`, `grant` version | No tenant business data; no audit writes |

### 5.5 Migration strategy **[RECOMMENDED]**

- versioned, forward-only and peer-reviewed;
- applied by a dedicated pipeline identity, never by application runtime;
- every tenant-table migration includes RLS policy verification;
- destructive changes require explicit owner approval and a rollback plan;
- migrations are not written, applied or tested by this specification;
- Phase 1 migrations may be authored only after Stage gates are satisfied.

### 5.6 Backup and recovery **[REQUIREMENTS; values DECISION REQUIRED]**

- encrypted PITR backups; object-store versioning; restore drill with RLS verification;
- RPO/RTO and retention values remain **[DECISION REQUIRED — arch D-019]**;
- no production Ona data in development or staging;
- recovery acceptance: a tenant-scoped dataset restored to a verified point, with RLS intact and a drill audit record.
- **Expanded recovery verification (AUDIT-27):** the restore drill must also verify backup encryption at rest, that backup encryption keys are held in the secret manager and can be rotated without losing recoverability, and that key rotation has been exercised in a drill. It must verify decommissioning/backup-purge behaviour (arch §7.6): a tenant marked for deletion is removed from active stores and its data is purged from backups according to the approved schedule. Audit continuity across restore must be confirmed.
- RPO/RTO values are not approved; the drill is specified, not executed.

---

## 6. User application

### 6.1 Delivery modes **[CONFIRMED]**

The same User application at `http://localhost:2700` must work as a full desktop web application, a responsive tablet application and an installable, app-like PWA on mobile phones. The PWA is mandatory and is **not** an alternative to a native app (arch §5.3, §24.1).

### 6.2 Phase 1 screens and behaviour

| Screen | Purpose | Data |
|---|---|---|
| Login callback | Complete OIDC flow | No business data |
| Business selector | Choose among validated memberships | Membership metadata only |
| Workspace shell | Navigation, header, user menu, business context | No invented business content |
| Dashboard placeholder | Layout and component demonstration | Labelled placeholder; no fabricated records |
| Settings | Preferences, notification consent, logout | Non-sensitive preferences only |
| Audit/approval placeholder | Future approval surface | Empty state; no actions |

No real CRM, customer, financial or AI data is shown in Phase 1.

### 6.3 Responsive behaviour **[CONFIRMED]**

- desktop: multi-column dashboards, wide tables, command palette;
- tablet: adaptive columns, split views, touch targets;
- mobile: single-column flows and **app-style bottom navigation**;
- mobile-first adaptation where appropriate;
- touch-friendly controls, no hover-only interaction, accessible alternatives;
- the desktop UI must not be compressed into a phone viewport (arch §5.4).

### 6.4 Installation **[CONFIRMED requirement]**

Manifest with name, short name, palette-aligned theme/background colours, `start_url`, scope, orientation preference and `display: standalone`; correctly sized icons; HTTPS (localhost exempt in development); registered service worker with a valid fetch handler (arch §5.4).

### 6.5 Offline behaviour **[CONFIRMED restrictions; RECOMMENDED mechanics]**

Per arch §5.7:

| Class | Offline rule |
|---|---|
| Application shell and static assets | Allowed; versioned service-worker precache; integrity checked |
| Non-sensitive preferences | Allowed; cleared on device logout |
| Non-sensitive unsynchronised drafts | Conditionally allowed; encrypted, short TTL, scoped to user+business, explicit conflict choice, never auto-committed |
| Business records | Not stored offline |
| Financial information | Not stored offline |
| Tokens and approval tokens | Not stored offline; in-memory only |
| Privileged actions | Never executable offline |

Logout, tenant switch, permission change and membership removal purge offline stores. Server is authoritative on conflict. No sensitive action may execute offline.

### 6.6 Server-authorised access

Client route guards check authentication only. Every sensitive read or action calls the backend, where tenant and policy are rechecked (arch §8.7).

---

## 7. Admin application

### 7.1 Separation **[CONFIRMED]**

The Admin application at `http://localhost:6660` is a separate deployable frontend, responsive but desktop-first, with a distinct OIDC audience (`platform-admin`). It is not an installable PWA requirement in Phase 1 (future decision arch D-052).

### 7.2 Phase 1 functions

| Function | Control |
|---|---|
| Register business | Admin grant + step-up; two-person approval; audit |
| Manage subjects and memberships | Admin grant; membership changes audited; privileged roles need two-person approval |
| Manage role definitions and grants | Two-person approval; different principal; version increment; policy refresh |
| Suspend business or account | Step-up; reason required; audit |
| View audit | Auditor or platform admin; append-only; no edit/delete path |
| Health and configuration | Minimal; no tenant data |
| Break-glass activation | Reason, two-person authorisation, automatic expiry, full logging, post-use review |

### 7.3 Audit and privilege controls

- all admin sessions logged with actor, time, IP/device, actions and reason (arch §8.6, §19.5);
- auditor role can read audit but cannot write it;
- Admin operators cannot edit or delete audit records;
- self-approval and requester=approver are denied;
- break-glass cannot modify its own permissions or bypass L4;
- Admin token is rejected on User endpoints and vice versa.

---

## 8. Design system

### 8.1 Approved palette **[CONFIRMED]**

| Token | Value | Usage |
|---|---|---|
| `color-white` | `#FFFFFF` | Base surfaces, light-mode text on dark |
| `color-black` | `#080B09` | Primary text, dark surfaces, high-contrast backgrounds |
| `color-neon` | `#B6FF00` | Primary actions, highlights, indicators, selected states |

Neon green must not be used as a large background fill or as text on white. No palette change is permitted without owner approval.

### 8.2 Typography and spacing **[RECOMMENDED]**

- system font stack with strong weights for headings and tabular numerals for data;
- 4 px spacing scale with 8/12/16/24/32/48 px steps;
- clear type scale for page title, section title, body, caption and status;
- high-contrast focus states using approved tokens.

### 8.3 Components **[RECOMMENDED]**

Buttons, navigation (sidebar for desktop, bottom navigation for mobile), data tables, cards, forms, status indicators, approval cards, empty states, dialogs, toasts and charts placeholders. All components are accessible and responsive by construction.

### 8.4 Accessibility **[CONFIRMED requirement; RECOMMENDED implementation]**

WCAG 2.2 AA: keyboard navigation, visible focus, labelled controls, screen-reader support, sufficient target size, contrast checking (especially neon), reduced-motion support and text resizing. Accessibility testing is required at §12.11.

---

## 9. Backend and API

### 9.1 API structure **[RECOMMENDED]**

- REST/JSON with `/v1` version prefix;
- OpenAPI as the machine-checkable contract;
- generated client types for both frontends;
- consistent error envelope: `code`, `message`, `correlation_id`, optional `details`;
- cursor pagination, filtering and idempotency keys for side-effecting POSTs;
- correlation ID propagated through logs, audit and traces.

### 9.2 Middleware order **[RECOMMENDED]**

1. correlation ID and request logging;
2. TLS/security headers/CORS/CSP;
3. **coarse pre-authentication protection** (AUDIT-02): IP/global token-bucket and connection caps only; no per-user or per-business assertions are possible before identity exists;
4. authentication (signature, issuer, audience, expiry, client binding);
5. session and denylist check;
6. tenant resolution and membership validation;
7. **authoritative post-authentication protection**: quotas keyed by `subject_id`, `business_id` and client, plus concurrency caps and bulkheads; this is where §19.2 per-user/per-business quotas are enforced;
8. policy evaluation (L1–L4, current grants);
9. use case execution;
10. audit writing via the `audit` module only — no direct gateway or domain-module write to audit tables (§2.3, §5.2);
11. error mapping.

**Protected paths:** authentication endpoints, health endpoints (`/v1/health/*`) and essential business access must not be subject to indiscriminate shedding at stage 3. Coarse pre-auth limits may apply only to clearly abusive source IPs/global volume, with a high ceiling; authoritative limits at stage 7 are keyed to identity and business. If either limiter is unavailable, privileged actions fail closed (503) while essential health checks remain answerable. Priority classes are defined in §19.2; numeric thresholds remain **[DECISION REQUIRED — P1-D19]**. This replaces the earlier single-stage ordering that placed all rate limiting before authentication.

### 9.3 Validation and error handling

All external input is validated at the boundary. Validation failures return a consistent 400 envelope with field details; unauthenticated 401; forbidden 403 with audit; not found 404 without leaking existence across tenants; rate limit 429; dependency failure 503 with fail-closed behaviour for privileged actions.

### 9.4 Rate limiting and audit events

Per-user, per-business and per-client rate limits recommended, with values **[DECISION REQUIRED]**. Audit events must include actor (human/system), tenant, action, resource, decision, reason, policy version, correlation ID and timestamp. Sensitive payloads and secrets are never logged.

### 9.5 API documentation and versioning

OpenAPI documents are generated from code and published for internal consumers. API version support window and sunset schedule remain **[DECISION REQUIRED — arch D-035]**. No endpoint is removed without a migration guide and owner decision.

### 9.6 Ordinary API caching and tenant-safe keys **[RECOMMENDED; P1-D27 DECISION REQUIRED]**

Phase 1 API response caching is separate from AI caching (arch §10.7). A cached ordinary API response must never cross a business boundary or outlive a permission change. The **mandatory key components** are:

| Component | Purpose |
|---|---|
| `business_id` | Hard tenant boundary |
| `subject_id` **and** current `grant_version` | Both are required: identity alone cannot detect a permission change, and a version alone cannot bind the response to a subject (N-04) |
| `policy_version` | Invalidates answers under changed permissions |
| `locale` | Prevents cross-locale response reuse |
| `route + normalised query hash` | Distinguishes endpoints and parameters |

The key is **conjunctive**: `business_id + subject_id + grant_version + policy_version + locale + route/query hash`. Neither subject identity nor grant version may substitute for the other. Purge on revocation is a **backstop**, not a substitute for a complete key. This ordinary API cache key remains distinct from the AI gateway cache key in arch §10.7 (`business_id`, `agent_id`, `policy_version`, `prompt_version`, `input_hash`); the two must not be conflated.

Cache entries are purgeable on logout, business switching, permission change, membership removal and token revocation (§4.2, §5.7). No cache key may omit `business_id`; a cache that cannot be keyed this way is disabled. **After cache loss, eviction or Redis recovery, entries are rebuilt only from authoritative server-side data under current authorisation and tenant context; the cache is never an authority for permissions or identity (N-03).** This replaces the earlier practice of pointing ordinary API caching at the AI-specific cache composition. The concrete key policy is **[DECISION REQUIRED — P1-D27]**; no cache behaviour is implemented or verified.

---

## 10. Security and AI governance

### 10.1 L1–L4 carried forward **[CONFIRMED]**

| Level | Phase 1 meaning |
|---|---|
| L1 | Read own-business foundation data; view audit where granted |
| L2 | Execute approved routine foundation actions (business selection, preference changes) |
| L3 | Role/grant changes, business suspension, break-glass, sensitive admin actions — human approval and step-up required |
| L4 | Credential exposure, ownership transfer, critical deletion, self-modification of permissions — denied and alerted |

No agent exists in Phase 1; the model is enforced for human and system actions so later agents inherit the same boundaries.

### 10.2 Prevention of unauthorised access

- fail closed on missing/invalid tenant context, policy error or revocation-service failure;
- no client-side authority;
- no cross-business query path;
- no self-granting;
- no tenant data access for admin without explicit grant;
- immutable audit for consequential actions.

### 10.3 AI boundaries reserved but not built

Phase 1 does **not** implement AI. It reserves:

- mandatory cache key components (arch §10.7): `business_id`, `agent_id`, `policy_version`, `prompt_version`, `input_hash`;
- tool permits evaluated per (business, agent, user) with authorisation before every call (arch §10.10);
- memory ownership by (business_id, agent_id, subject_id), TTL and purge on revocation;
- orchestrator as non-authoritative, using the policy engine only;
- untrusted content classification for all future external input.
- **Gateway cache safety (AUDIT-18; arch §10.10):** when a model gateway is introduced in Phase 3, its prompt/response, embedding and retrieval caches must use the complete tenant-safe key composition. **If the gateway product cannot guarantee that key, its cache must be disabled**; a prompt-only cache is prohibited. This condition is carried forward unchanged and is not decided by this specification.

These are design constraints for later phases, not implemented behaviour.

### 10.4 Implementation gates carried forward

D-010 (RLS/pooling), D-014 (revocation ceiling), D-015 (identity authority), D-016 (admin separation), D-017 (audience validation), D-019 (DR), D-021 (tenant transport), D-033 (hosting), D-041 (IdP), D-051 (secrets) and the new database-hardening gate (arch §7.7) all bind Phase 1 stages.

---

## 11. Infrastructure and development environments

### 11.1 Environment requirements

| Environment | Purpose | Data rules |
|---|---|---|
| Local development | Developer iteration on `localhost:2700` and `:6660` | Synthetic businesses/users only; no Ona data; no real credentials |
| Staging | Integration, security tests, PWA device matrix | Synthetic data; no production secrets; mirrors production controls |
| Production | Not part of Phase 1 delivery | No deployment until owner authorisation and gates satisfied |

Secrets are injected from a secret manager, never committed (arch §20.2). Product selection is **[DECISION REQUIRED]**.

### 11.2 Decisions still requiring owner approval

Hosting approach (managed containers vs k3s), IdP product, database hosting, object storage, secrets manager, observability mode, region/data residency, RPO/RTO, API sunset window, core stack acceptance (D-037/038/039), event-bus policy (none initially recommended), accessibility/localisation scope and notification providers (later phases). None is resolved by this document.

### 11.3 Prohibitions

No production Ona connection; no live financial transactions; no external provider integration with real customer data; no service deployment; no package installation or migration execution as part of this documentation task.

---

## 12. Testing

All tests below are **specified, not executed**. No pass result is claimed.

### 12.0 Standard test-matrix format **[RECOMMENDED]**

Every test case in §12 uses the same fields: **Case**, **Objective**, **Setup**, **Positive criterion**, **Negative criterion**, **Failure condition**, **Pass/fail rule**, **Evidence**, **Phase**. Where an existing subsection uses a shorter table, the missing fields are defined here and apply to it. Positive criteria state what must succeed; negative criteria state what must be denied; failure conditions are any deviation; evidence is retained artifacts, not verbal assertions. No test may be reported as passed until executed and evidence retained.

### 12.1 Authentication

| Case | Expected | Failure condition | Pass criterion | Evidence |
|---|---|---|---|---|
| Valid OIDC login with PKCE | Session created; subject linked | Token accepted without PKCE/state validation | All negative cases rejected | Callback logs, test output |
| Wrong audience token | 401 | Admin token accepted on User endpoint or vice versa | Cross-audience always denied | Audience matrix results |
| Expired / tampered token | 401 | Any acceptance | Signature/expiry failures denied | Test logs |
| Logout | Session and denylist updated; PWA stores cleared | Session still usable | Replay after logout denied | Session audit |

### 12.2 Authorisation

| Case | Expected | Pass criterion |
|---|---|---|
| L1 read within business | Allowed | Own business data returned |
| L2 routine action with grant | Allowed | Action audited |
| L2 without grant | Denied | 403 + audit |
| L3 without approval | Blocked | No side effect |
| L4 attempt | Denied + alert | No UI path, alert recorded |
| Stale token with revoked grant | Denied | Current grant consulted |

### 12.3 Business isolation / cross-business attempts

Per arch §34.1: two synthetic businesses, membership in A only, forged `business_id=B`; pass only if every case denies or returns zero B rows. Any B exposure fails the phase. Evidence: seed manifest, request/response logs, audit, CI result.

### 12.4 Admin separation

Per arch §34.8: console access alone confers no rights; self-approval denied; requester=approver denied; audit immutable; break-glass expires; wrong-audience tokens rejected. Pass only if all cases denied as expected and audit shows both approvers.

### 12.5 Database RLS and pooled connections

Per arch §34.2: alternation of tenants A/B/C on one pooled connection; cases include commit, rollback, missing context, malformed context, missing `SET LOCAL`, concurrent tenants and owner-role query. Pass requires FORCE RLS, `USING` and `WITH CHECK` on every tenant table and zero cross-tenant rows. Evidence: SQL policy dumps, connection IDs, role listing, CI result.

**Explicit cross-tenant write cases (AUDIT-15):**
| Case | Setup | Positive criterion | Negative criterion | Failure condition |
|---|---|---|---|---|
| INSERT into business B from A context | Valid A tenant context; target row `business_id=B` | Insert rejected with no row created | None | Any B row created |
| UPDATE a B row from A context | A context; existing B row | Update affects zero rows | Any B row modified | Modified B row visible |
| DELETE a B row from A context | A context; existing B row | Delete affects zero rows | Any B row removed | Row count decreases |
| Missing `WITH CHECK` | Tenant table policy with `USING` only | Test fails at policy-inspection stage | Policy accepted without `WITH CHECK` | Test suite passes despite absent `WITH CHECK` |

Pass/fail: all four cases must satisfy the positive criterion; any negative outcome fails Stage 2. Evidence: test output, row counts, SQL policy dumps, CI result.

### 12.6 Business switching

| Case | Expected | Pass criterion |
|---|---|---|
| Switch to business with membership | Context changes; switch audited | Correct new context |
| Switch to business without membership | 403; previous context intact | No data exposure |
| Switch with stale PWA cache | Previous business data purged | Storage inspection clean |

### 12.7 Session revocation

Per arch §34.7: revoke grant/membership/session; verify privileged actions denied within the approved propagation ceiling; denylist outage fails closed for privileged actions; queued work revalidates. Pass requires measured propagation within the ceiling and zero privileged actions by revoked principals. **Ceiling value is DECISION REQUIRED before this test can pass.**

### 12.8 API security

Validation, error envelope, rate limiting, correlation IDs, OpenAPI conformance, no sensitive data in logs, no tenant existence leakage on 404. Pass requires all boundary tests green and documented API contract.

### 12.9 PWA responsiveness and offline restrictions

Per arch §34.9: device matrix, installation via manifest, offline toggle, storage inspection across service-worker cache, localStorage and IndexedDB; privileged action attempt offline; tenant switch and logout purge; update prompt. Pass requires zero business/financial/token data in any offline store and no offline privileged action.

### 12.10 Backup and recovery

Restore drill on synthetic data: recover tenant-scoped dataset to verified point, RLS intact, audit record of drill. Pass requires successful restore and policy verification. **RPO/RTO values DECISION REQUIRED.**

Expanded criteria (AUDIT-27): the drill must verify backup encryption at rest, exercise encryption-key rotation while preserving recoverability, and verify decommissioning/backup-purge behaviour (a decommissioned tenant's data is absent from active stores and purged from backups per the approved schedule). Evidence: restore log, key-rotation record, purge verification, drill audit record. None has been executed.

### 12.11 Accessibility

WCAG 2.2 AA checks: keyboard-only navigation, focus visibility, screen-reader labels, contrast, target size, reduced motion. Pass requires zero critical accessibility defects on the Phase 1 shells.

### 12.12 Audit-writing failure (N-01)

| Field | Specification |
|---|---|
| Objective | Prove no consequential action is committed without its audit record, and no module bypasses the audit writer roles. |
| Setup | Tenant A and platform events; `audit` module with both writer roles; forced audit INSERT failure; attempt by gateway and a domain module to write audit tables directly. |
| Positive criterion | Normal event written to the correct table by the correct writer role with correlation ID; write confirmation returned to caller. |
| Negative criterion | Direct gateway/domain INSERT rejected by database privileges; tenant event never appears in platform table and vice versa. |
| Failure condition | Action committed without audit; event silently dropped; direct write succeeds; UPDATE/DELETE on audit tables succeeds. |
| Pass/fail | Forced audit failure denies or holds and rolls back the triggering action, raises an alert and dead-letters the event; all direct-write attempts fail at the database. |
| Evidence | Correlation IDs, writer-role audit, DB privilege listing, failed-write alert, dead-letter record, CI result. |
| Phase | Executable Stage 6; repeated in Stage 9. |

### 12.13 Per-business resource contention (N-06)

| Field | Specification |
|---|---|
| Objective | Prove a saturated business cannot starve another business's critical path. |
| Setup | Three synthetic businesses A/B/C from §21.2; business A receives 60% of a generated request/job load; B and C receive normal critical and read traffic; per-business semaphore, weighted queue and DB pool limits active. |
| Concurrent workload / duration | Fixed request and job concurrency for the duration of the soak window defined in §21.1; exact concurrency values are set by the §21.2 seed manifest, not invented here. |
| Expected behaviour | Business B's authentication, tenant resolution and essential reads remain admitted; queue depth per business stays within its configured limit; scheduling weights are honored; no cross-business work reordering. |
| Maximum acceptable latency | Business B critical-path latency must remain within the **§20.1 read API p95 target (≤300 ms)** once that budget is accepted under **P1-D23**. Until P1-D23 is decided the numerical threshold is **PENDING**; the test may be executed but cannot be marked passed against an unapproved budget. |
| Failure condition | B critical requests shed or timed out; B latency exceeds the accepted threshold; A consumes more than its queue/pool share; unbounded queue growth. |
| Pass/fail | All isolation and fairness conditions met under saturation; evidence retained; no pass claim while P1-D23 is unresolved. |
| Evidence | Per-business queue-depth and pool-checkout metrics, latency percentiles, admission/shed counters, CI result. |
| Phase | Stage 6 implementation and test; repeated in Stage 9. |

---

## 13. Implementation sequence

Stages are small and independently reviewable. Expected file/module paths are **proposals**, not created files. No stage may begin until its owner decisions and gates are satisfied.

```mermaid
graph LR
    S1["S1 Decisions + environment"] --> S2["S2 Database + RLS"]
    S2 --> S3["S3 Identity + sessions"]
    S3 --> S4["S4 Tenancy + membership"]
    S4 --> S5["S5 Policy engine"]
    S5 --> S6["S6 API + audit"]
    S6 --> S7["S7 User app + PWA"]
    S6 --> S8["S8 Admin app"]
    S7 --> S9["S9 Security tests"]
    S8 --> S9
    S9 --> S10["S10 Acceptance + review"]
```

### Stage 1 — Decisions and environment foundation

| Field | Detail |
|---|---|
| Objective | Resolve Phase 1 blockers and define local/staging environments |
| Dependencies | Owner review of this specification |
| Deliverables | Signed decision record; environment configuration schema; repository conventions |
| Expected files | `infra/`, `packages/config/`, `docs/development/` records |
| Security implications | Wrong choices here affect every later stage |
| Tests | Environment secret scan; no credentials in repository |
| Acceptance | **Stage 1 blocking decisions only** are resolved: P1-D01, P1-D02, P1-D03, P1-D04, P1-D05, P1-D14, P1-D15, P1-D25. P1-D21 (Phase 1 acceptance) belongs to Stage 10 and is **not** a Stage 1 dependency. |
| Owner decisions | Hosting, IdP, DB hosting, secrets, core stack, observability, event bus, tooling |

### Stage 2 — Database and RLS foundation

| Field | Detail |
|---|---|
| Objective | Establish tenant-safe schema, roles and policies |
| Dependencies | Stage 1; D-039 physical isolation decision |
| Deliverables | Proposed migrations (authored only after gate), role definitions, RLS policy set, unit-of-work wrapper |
| Expected files | `services/api/persistence/`, `infra/database/` |
| Security implications | Highest-risk stage; owner bypass or missing WITH CHECK would compromise all later data |
| Tests | §12.3, §12.5 (including explicit cross-tenant INSERT/UPDATE cases), §12.10 |
| Acceptance | All tenant tables FORCE RLS; `USING`/`WITH CHECK` verified; pooled connection tests pass; tenant and platform audit stores separated with INSERT-only grants and no UPDATE/DELETE privilege |
| Owner decisions | D-019, D-039, **P1-D26** (audit separation model) |

### Stage 3 — Identity and sessions

| Field | Detail |
|---|---|
| Objective | Implement OIDC login, logout, MFA policy, session and revocation |
| Dependencies | Stage 2; IdP product decision |
| Deliverables | Auth module, session store, **durable `revocation_event` and grant/session versioning**, Redis denylist with rebuild-from-durable-state, IdP webhook verification with signature/timestamp/replay/authenticity/failure handling (§4.1, §4.2) |
| Expected files | `services/api/identity/`, `services/api/security/` |
| Security implications | Audience errors, revocation failure or Redis loss can enable privilege misuse |
| Tests | §12.1, §12.7 including a Redis-loss case where revoked principals remain denied |
| Acceptance | Audience matrix passes; revocation survives Redis flush; reconstruction fails closed; webhook negatives rejected |
| Owner decisions | P1-D07 (token lifetime, propagation ceiling), P1-D09 (MFA factors), P1-D02 (IdP product), **P1-D08 (user registration model — required before subject linking is implemented)** |

### Stage 4 — Tenancy and membership

| Field | Detail |
|---|---|
| Objective | Business registry, provisioning, membership and switching |
| Dependencies | Stages 2–3; D-021 transport decision |
| Deliverables | Tenancy module, provisioning checklist, switch endpoint, audit events |
| Expected files | `services/api/tenancy/`, `apps/user-web/business/` |
| Security implications | Weak membership validation enables cross-business access |
| Tests | §12.3, §12.6 |
| Acceptance | Cross-business attempts denied; switches audited; caches purged; subject-first provisioning order verified (§3.1) |
| Owner decisions | D-021 only. P1-D08 is a **Stage 3** prerequisite (§15, §3.1) and must already be resolved. |

### Stage 5 — Policy engine

| Field | Detail |
|---|---|
| Objective | Implement RBAC/ABAC and L1–L4 checks using current grants |
| Dependencies | Stages 3–4 |
| Deliverables | Grant store, policy evaluator, approval state machine, two-person approval |
| Expected files | `services/api/policy/` |
| Security implications | Stale or self-granted permissions are critical failures |
| Tests | §12.2, §12.4 |
| Acceptance | All level tests pass; no self-grant; no grant above own level; no platform/group grants by business roles; approval enforced server-side; role→permit matrix (§4.4) verified |
| Owner decisions | P1-D10 (role catalogue), P1-D11 (approver rule) |

### Stage 6 — API and audit foundation

| Field | Detail |
|---|---|
| Objective | Expose foundation API with middleware and append-only audit |
| Dependencies | Stages 3–5; API sunset decision for documented policy |
| Deliverables | OpenAPI contract, generated types, two-stage middleware (§9.2), bounded `jobs` module with priority/DLQ (§2.1), tenant-safe API cache policy (§9.6), audit writer |
| Expected files | `services/api/api/`, `services/api/jobs/`, `packages/api-client/` |
| Security implications | Middleware order, log scrubbing, cache key completeness, worker isolation |
| Tests | §12.4, §12.8, §12.12 (audit-writing failure), §12.13 (resource contention) plus arch §34.4 base job cases and §9.6 cache cases |
| Acceptance | OpenAPI valid; security headers present; no secrets in logs; per-user/per-business quotas enforced only after tenant resolution; cache keys include all mandatory components |
| Owner decisions | D-035, P1-D19 (rate limits), P1-D27 (API cache policy), P1-D15 (event bus), P1-D25 (tooling) |

### Stage 7 — User application and PWA

| Field | Detail |
|---|---|
| Objective | Deliver responsive User shell and installable PWA |
| Dependencies | Stages 2, 4, 6; design system decision |
| Deliverables | Desktop/tablet/mobile layouts, manifest, service worker, offline rules |
| Expected files | `apps/user-web/`, `packages/design-system/`, `packages/pwa/` |
| Security implications | Offline storage must never contain business data or tokens |
| Tests | §12.9, §12.11 |
| Acceptance | Installable on device matrix; zero sensitive offline data |
| Owner decisions | Design system implementation, localisation scope |

### Stage 8 — Admin application

| Field | Detail |
|---|---|
| Objective | Deliver separated desktop-first Admin shell |
| Dependencies | Stages 5–7 |
| Deliverables | Admin screens for business/user/grant/audit/health; break-glass flow |
| Expected files | `apps/admin-web/` |
| Security implications | Admin separation and audit immutability |
| Tests | §12.4 |
| Acceptance | No auto-admin; two-person approval; audit immutable; break-glass expires |
| Owner decisions | Break-glass expiry, MFA policy |

### Stage 9 — Security test execution

| Field | Detail |
|---|---|
| Objective | Execute all Phase 1 security tests and retain evidence |
| Dependencies | Stages 2–8 |
| Deliverables | Executed test suites, evidence pack, defect fixes |
| Expected files | `tests/`, `docs/development/` evidence records |
| Security implications | No control is verified until this stage passes |
| Tests | §12.1–§12.11 |
| Acceptance | All pass criteria met; no critical defects open |
| Owner decisions | None beyond earlier stages |

### Stage 10 — Acceptance and security review

| Field | Detail |
|---|---|
| Objective | Produce Phase 1 completion record and security review |
| Dependencies | Stage 9 |
| Deliverables | Completion record, security review, residual risk list |
| Expected files | `docs/development/PHASE-1-COMPLETION.md` (future, not created now) |
| Security implications | Owner must not accept documentation as evidence of security |
| Tests | Review of §12 evidence |
| Acceptance | Owner acceptance recorded; remaining gates listed for Phase 2 |
| Owner decisions | Phase 1 acceptance |

### 13.1 Correction dependency and sequencing summary **[RECOMMENDED]**

Preserves the dependency summary in `PHASE-1-INDEPENDENT-AUDIT.md` Part E. No stage depends on an approval that only becomes relevant in a later stage.

| Blocker | Affected correction | Blocks | Owner decision required |
|---|---|---|---|
| Audit-store separation (AUDIT-01) | §5.2, §5.3, §5.4 | Stage 2, Stage 6 | P1-D26 |
| Cross-tenant write tests (AUDIT-15) | §12.5 | Stage 2 | — (evidence required) |
| Durable revocation and Redis-loss test (AUDIT-03) | §4.2, §12.7 | Stage 3 | P1-D07 |
| IdP webhook authenticity (AUDIT-17) | §4.1 | Stage 3 | P1-D02 |
| Subject-first provisioning (AUDIT-16) | §3.1 | **Stage 3** (registration model decided before subject linking); verified in Stage 4 | P1-D08 |
| Role→permit matrix (AUDIT-04) | §4.4 | Stage 5 | P1-D10, P1-D11 |
| Two-stage rate limiting (AUDIT-02) | §9.2 | Stage 6 | P1-D19 |
| Jobs module and isolation mechanism (AUDIT-08/19) | §2.1, §2.2, §19.2 | Stage 6 | P1-D15 |
| API cache policy (AUDIT-13) | §9.6 | Stage 6 | P1-D27 |
| Tooling gate (AUDIT-21) | §17.6 | Stage 6 | P1-D25 |
| Performance budgets/profile (AUDIT-10/11/12) | §20.1, §20.2 | Stage 9/10 | P1-D23 |
| Capacity and cost models (AUDIT-05/06/07/20) | §18.2, §18.3, §18.6, §22 | Overall owner acceptance | P1-D24 (+ P1-D01/D03/D14) |

Evidence-only items (no owner decision): §12.5 write cases, §12.7 Redis-loss case, §12.10 expanded DR checks, §21 test dataset definitions.

---

## 14. Technology evaluation

All recommendations below are unapproved unless labelled **[CONFIRMED]**.

### 14.1 Frontend: React + TypeScript + Vite **[RECOMMENDED]**

Alternatives: Next.js with RSC, Angular, Vue/Nuxt. Advantages: shared types, fast tooling, straightforward PWA, static hosting. Disadvantages: no SSR, service-worker complexity. Cost: low static hosting. Security: client holds no authority; token and cache scope must be controlled. Maintenance: large ecosystem. PWA delivery itself is **[CONFIRMED]**; the stack is not.

### 14.2 Backend: NestJS + TypeScript with Fastify **[RECOMMENDED]**

Alternatives: FastAPI, Go, bare Fastify/Express, Spring Boot. Advantages: DI, guards, interceptors, testability, shared language. Disadvantages: Node CPU limits, decorator metadata. Cost: modest containers. Security: guard ordering must be validation → tenant → policy (§9.2). Maintenance: strong conventions.

### 14.3 Database: PostgreSQL with RLS **[RECOMMENDED; physical isolation DECISION REQUIRED]**

Alternatives: schema/database-per-business, CockroachDB, MySQL, MongoDB. Advantages: ACID, RLS, JSONB, PITR. Disadvantages: RLS correctness must be tested; vertical scaling ceiling. Cost: low vs physical isolation. Security: FORCE RLS, no BYPASSRLS, `WITH CHECK`, pooled `SET LOCAL`. Maintenance: migration discipline required.

### 14.4 Identity: Keycloak or hosted IdP **[DECISION REQUIRED]**

Keycloak advantages: control, no seat licence, residency. Disadvantages: HA/upgrade burden. Hosted advantages: low operations. Disadvantages: recurring cost, less control. Security: IdP authenticates only; application authorises. Maintenance: key rotation and backup ownership differ.

### 14.5 Cache/jobs: Redis with BullMQ, no separate broker **[RECOMMENDED]**

Alternatives: RabbitMQ, Celery, Temporal, NATS/Kafka. Advantages: existing infrastructure for denylist, rate limits and idempotency. Disadvantages: weaker broker durability. Cost: low. Security: signed payloads and fail-closed handling (arch §16.4). Maintenance: simple. Broker adoption is **[DECISION REQUIRED]**.

### 14.6 Secrets: Infisical/cloud-native vs Vault **[DECISION REQUIRED]**

Advantages of simpler options: lower operations. Vault advantages: richer controls. Security requirement: no credentials in code or Git; rotation and audit. Cost: Vault higher operational cost.

### 14.7 Hosting: managed containers vs k3s **[DECISION REQUIRED]**

Managed: lower operations, less control. k3s: control and cost, more operations. Security responsibilities differ (network, HA, secrets). Region and residency evidence required before selection.

### 14.8 Observability: OpenTelemetry + Grafana **[RECOMMENDED; mode DECISION REQUIRED]**

Alternatives: Datadog/New Relic. Advantages: vendor-neutral, no per-host licence. Disadvantages: self-host operations. Security: scrub PII/secrets; audit store immutable. Maintenance: retention and alert routing must be owned.

### 14.9 IaC/CI: Terraform + GitHub Actions **[RECOMMENDED]**

Alternatives: Pulumi, CDK, cloud-native pipelines. Advantages: maturity, review gates. Disadvantages: Terraform state handling. Security: state must be encrypted and access-controlled.

### 14.10 Design system and PWA implementation **[CONFIRMED requirement; RECOMMENDED mechanics]**

Token-driven CSS with headless accessible primitives recommended; MUI/Ant Design alternative faster but less distinct. Palette and PWA are confirmed; implementation approach is not.

### 14.11 API contract: REST + OpenAPI **[RECOMMENDED]**

Alternatives: GraphQL, gRPC. Advantages: simple caching, generated clients, clear versioning. Disadvantages: possible over-fetching. Sunset window **[DECISION REQUIRED]**.

---

## 15. Owner decision register for Phase 1

No decision below is resolved by this document **except P1-D22**, which the owner has already approved as Option C (§17.0). P1-D23 through P1-D27 are added by the correction pass and are **[DECISION REQUIRED]**. "Recommended" is advice only; no owner decision has been made by the author.

| ID | What must be decided | Options | Recommendation | Cost / security implication | Blocks |
|---|---|---|---|---|---|
| P1-D01 | Hosting approach | Managed containers; k3s | Managed if ops capacity limited | Ops vs control; region/residency | Stage 1 |
| P1-D02 | Identity provider | Keycloak self-hosted; hosted IdP | Decide on control-vs-ops | Licence vs HA burden; authn authority | Stage 1 |
| P1-D03 | Database hosting and physical isolation | Managed PostgreSQL; self-hosted; schema/db-per-business | Managed shared RLS default | Cost vs isolation strength; D-039 | Stage 2 |
| P1-D04 | Secrets manager | Infisical/cloud-native; Vault | Lower-ops option | Cost vs control; credential safety | Stage 1 |
| P1-D05 | Core stack acceptance | React/Vite + NestJS/Fastify + PostgreSQL | Accept proposals as documented | Shared types vs alternatives | Stage 1 |
| P1-D06 | Tenant selection transport | Session claim + header; subdomain; path | Session claim + validated header | Forgery surface; D-021 | Stage 4 |
| P1-D07 | Token lifetime and revocation ceiling | Short TTL values; propagation seconds | Short tokens, bounded ceiling | Security vs friction; §12.7 | Stages 3, 9 |
| P1-D08 | User registration model | Admin-provisioned; self-registration | Admin-provisioned for Phase 1 | Abuse risk vs convenience | Stage 3 |
| P1-D09 | MFA and step-up factors | TOTP; SMS; hardware key; combinations | TOTP minimum for privileged roles | Cost/security; §12.1 | Stage 3 |
| P1-D10 | Role catalogue | Proposed roles in §4.4 | Accept with changes as needed | Least privilege; §12.2 | Stage 5 |
| P1-D11 | Two-person approver rule | Distinct roles; distinct principals only | Distinct roles and principals | Collusion risk; §12.4 | Stage 5 |
| P1-D12 | Break-glass expiry and authority | Hours; defined approvers | Time-limited, two-person, logged | Emergency access risk | Stage 8 |
| P1-D13 | RPO/RTO and retention | Proposed ranges; explicit values | Approve explicit values | Cost vs recovery; §12.10 | Stage 2, 10 |
| P1-D14 | Observability mode/retention | Self-hosted; managed | Managed early if capacity limited | Cost vs ops; log privacy | Stage 1 |
| P1-D15 | Event-bus policy | None; Redis Streams; broker | None initially | Extra infrastructure vs decoupling | Stage 1/6 |
| P1-D16 | API sunset window | Minimum support period | Approve a window | Compatibility vs maintenance | Stage 6 |
| P1-D17 | Design system implementation | Tokens + headless primitives; component library | Tokens + headless | Distinct look vs speed | Stage 7 |
| P1-D18 | Accessibility/localisation scope | WCAG 2.2 AA + languages | AA baseline; languages later | Cost vs reach | Stage 7 |
| P1-D19 | Rate-limit values | Per-user/business/client thresholds | Set conservative values | Availability vs abuse | Stage 6 |
| P1-D20 | PWA device matrix | Defined browsers/devices | Approve matrix | Test cost vs coverage | Stage 7 |
| P1-D21 | Phase 1 acceptance | Evidence pack in §12 and §13 | Accept only with executed evidence | Gate integrity | Stage 10 |
| P1-D22 | Code-organisation direction | Option C; other options not specified | **Option C — APPROVED by owner** | Governs module/file organisation only; does not authorise code | Resolved — no longer blocks |
| P1-D23 | Performance budgets and measurement profile | Accept §20.1 targets with §20.2 profile; revise targets; defer acceptance | Accept budgets with a fixed, reproducible profile (recommended, not approved) | Security: none directly; operational: ambiguous pass criteria permit arbitrary acceptance | Cost: device lab and RUM tooling; profiling effort | Stage 9/10 cannot pass without it |
| P1-D24 | Capacity workload model and AI/comms workload model | Accept §18.2/§18.6 derived assumptions; revise ratios; defer 100M sizing | Accept the derived model as a planning basis only (recommended, not approved); no capacity claim | Security: under-provisioning can cause overload and fail-open risk; operational: oversizing wastes cost | Cost: drives every hosting, DB and AI budget decision | Overall owner acceptance; informs P1-D01/D03/D14 |
| P1-D25 | Development and CI tooling approval | pnpm + dependency-cruiser + boundary lint + Terraform + GitHub Actions; alternatives in §14 | Accept the proposed tooling set (recommended, not approved) | Security: boundary/cycle checks prevent coupled modules that weaken isolation | Cost: CI runtime and licences, if any | Stage 6 §17.6 implementation gate |
| P1-D26 | Audit-store separation model | Separate tenant/platform tables with INSERT-only roles (recommended); single table with complex policies; other model | Separate stores as specified in §5.2–§5.4 (recommended, not approved); **no generic BYPASSRLS** | Security: mixed table risks invisible platform audit or cross-tenant tenant audit; separation preserves arch §7.7 | Cost: one additional table, roles and audit pipeline | **Stage 2 and Stage 6** |
| P1-D27 | Phase 1 API cache key and invalidation policy | Key per §9.6 with purge on logout/switch/revocation; disable caches; other key | Accept §9.6 key composition (recommended, not approved) | Security: omitting business_id or grant version risks cross-tenant hits or stale authorised responses | Cost: lower cache hit rate if strict keys reduce reuse | **Stage 6** |

Decisions that do not block Phase 1 but must be resolved later: Nigerian providers (P1 later), data residency, Temporal, analytics thresholds, AI budgets/gateway/orchestration, native timing, voice step-up, consent windows, notification providers, group minimum size, memory retention.

---

## 16. Phase 1 acceptance criteria

Phase 1 is accepted only when:

1. every blocking decision in §15 is recorded as resolved by the owner;
2. all Stage 1–10 deliverables exist and acceptance criteria are met;
3. every test in §12 has been executed with retained evidence and pass criteria met;
4. the **arch §34** security matrices for cross-business access (arch §34.1), RLS/pooling (§34.2), background jobs (§34.4), revocation and IdP webhooks (§34.7), admin escalation (§34.8) and PWA offline (§34.9) have passed. AI cache/retrieval (§34.5), prompt injection (§34.6) and PII handling (§34.10) apply in Phases 2–4 and are **not** Phase 1 acceptance criteria;
5. RLS is verified with FORCE, USING and WITH CHECK on every tenant table;
6. no production Ona data or connection exists and no financial transaction was executed;
7. a security review and residual-risk record are accepted;
8. the owner signs the Phase 1 completion record.

Documentation of a control is not evidence of the control. Nothing in this specification may be reported as implemented or tested until stages are executed and evidence is retained.

---

## 17. Modular code organisation **[MANDATORY ENGINEERING PRINCIPLE]**

### 17.0 Approved direction — Option C **[APPROVED]**

The owner has approved **Option C** as the code-organisation direction for Padi Mi. Option C is the balanced modular structure defined in this section: independent domain modules with explicit boundaries, inward dependency rules, reusable focused components, clear interfaces, independent testing, and pragmatic maintainability thresholds. It avoids both giant coupled files and excessive fragmentation into tiny files.

The alternatives were not supplied in the governing documents or in this specification; this document records only the approved direction and its stated rules. It does not invent or characterise Options A and B. Approval of Option C governs organisation, not technology selection, and does not authorise implementation.

### 17.1 Objective

Unrelated functionality must never be crowded into giant files or tightly coupled modules. Under Option C the codebase is organised so that each business domain is independent, testable in isolation, and changeable without affecting unrelated features.

The direction is enforced through: **separation of concerns** (each module and component has one clearly defined responsibility); **reusable components** (shared only when genuinely reused); **clear interfaces** (published contracts between modules, never internal imports); **dependency rules** (inward dependencies, no cycles); and **independent testing** (every module testable without its peers). Changes to one feature must not unnecessarily affect unrelated features.

### 17.2 Domain module map

Phase 1 domain modules: `identity`, `tenancy`, `policy`, `audit`, `platform-admin`. Later phases add `crm`, `comms`, `ai`, `workflow`, `finance-read`, `reporting` as additional modules — never by extending a foundation module with unrelated logic.

| Rule | Requirement |
|---|---|
| Domain separation | Each domain owns its entities, use cases, validation and data access. No domain imports another domain's internals. |
| Published interfaces only | Cross-domain calls go through explicit interfaces or domain events defined in a shared kernel. |
| Shared kernel | Kept minimal: identifiers, `TenantContext`, error types, clock, correlation IDs. No business rules. |
| Independently testable | Every module has its own unit and integration tests that run without starting other modules. |
| No duplicated business logic | A rule has one authoritative implementation; UI and API call it rather than reimplementing it. |
| No circular dependencies | Enforced by automated checks (§17.7), not by discipline alone. |

### 17.3 Backend module structure **[RECOMMENDED]**

Each module follows the same layering:

```
services/api/src/<domain>/
  domain/          entities, value objects, domain rules
  application/     use cases, application services, ports/interfaces
  infrastructure/  repositories, adapters, external clients
  api/             controllers, route definitions, request/response mapping
  validation/      schemas for external input
  tests/           unit + integration + permission tests
```

Dependency direction is inward: `api → application → domain`; `infrastructure → application/domain` through ports. `domain` depends on nothing outside the shared kernel. Controllers contain no business rules; repositories contain no use-case logic.

### 17.4 Frontend structure **[RECOMMENDED]**

```
apps/user-web/src/features/<feature>/
  components/   focused reusable UI components
  pages/        route-level composition
  hooks/        behaviour hooks
  api/          generated client calls and query keys
  types/        local view models
  tests/        component and interaction tests
```

Components have one clear responsibility. Shared components live in `packages/design-system` only when used by two or more features. Feature-specific state stays inside the feature.

```mermaid
graph TB
    UI["API layer<br/>controllers + validation"] --> APP["Application layer<br/>use cases + ports"]
    APP --> DOM["Domain layer<br/>entities + rules"]
    INF["Infrastructure<br/>repositories + adapters"] --> APP
    INF --> DOM
    DOM --> KERNEL["Shared kernel<br/>ids, TenantContext, errors"]
    UI -.->|"no direct imports"| INF
    F1["Feature A"] -.->|"published interface only"| F2["Feature B"]
```

### 17.5 File-size and complexity guidelines under Option C **[APPROVED direction; thresholds RECOMMENDED]**

The approved maintainability guideline is to **aim for approximately 100–300 lines for ordinary source files**. **300 lines is a review threshold, not an absolute limit**: a larger file is acceptable when its responsibility is coherent and a clear technical justification is recorded. Never combine unrelated functionality simply to reduce the number of files. Conversely, avoid excessive fragmentation into tiny files that make navigation difficult.

| Measure | Target / guideline | Review threshold | Note |
|---|---|---|---|
| Ordinary source file | Approximately 100–300 lines | >300 lines triggers review | Review, not rejection; larger files need recorded justification |
| React component | Same 100–300 aim | >300 lines triggers review | Split by responsibility, not by line count alone |
| Function/method | Aim ≤50 lines | >100 lines triggers review | Prefer named helpers |
| Cyclomatic complexity | Aim ≤10 | >15 triggers review | Refactor branching into policy/strategy objects |
| Maximum nesting depth | ≤3 | >4 triggers review | Early returns preferred |
| Imports per file | Aim ≤12 | >20 triggers review | High fan-out suggests mixed responsibility |
| Props per component | Aim ≤8 | >12 triggers review | Group related props or split component |
| Public exports per module | Aim ≤10 | >20 triggers review | Module surface too broad |
| File fragmentation | Prefer cohesive files | Many very small files in one module | Do not split solely to satisfy a count; excessive fragmentation harms navigation |

Complex responsibilities must be split into **independently maintainable modules**, not merged into one file or scattered across tiny fragments. Line counts and complexity scores remain **maintainability warnings**, not proof of good design: a short file can still be badly coupled, and a long file may be fully justified. Every exception is recorded in review. Test files and generated code are excluded from hard gates.

### 17.6 Automated checks **[MANDATORY; tooling RECOMMENDED]**

CI must run:

- dependency-cycle detection (e.g., dependency-cruiser) — **fails build** on any cycle;
- module-boundary lint rules (e.g., ESLint boundaries or Nx tags) — **fails build** on forbidden cross-domain imports;
- file-length and complexity rules — 300-line and other §17.5 review thresholds reported as warnings requiring review, not automatic rejection; only critical complexity (>15), dependency cycles and boundary violations fail the build;
- duplication detection for business rules;
- unit, integration and permission tests per module;
- maintainability dashboard trend reporting.

**[IMPLEMENTATION GATE]** module boundary rules and cycle detection must exist before Stage 6, so later modules cannot be added in a coupled way. Tool choice is **[RECOMMENDED]** and requires owner acceptance under **P1-D25** (§15); until P1-D25 is decided, the gate has no approved tooling and Stage 6 cannot pass.

---

## 18. 100-million-user scalability objective **[LONG-TERM DESIGN TARGET]**

### 18.1 Statement of objective

Padi Mi is to be designed for a long-term capacity objective of **100 million registered users across the entire ecosystem**, and for a high-concurrency operating model that can scale toward very large simultaneous traffic volumes. This is a **design target**, not a claim. 100 million registered users does **not** mean 100 million simultaneous users. No capacity claim may be made without the tests and infrastructure evidence in §21.

### 18.2 Capacity derivation **[PROPOSED planning model; all inputs P1-D24 DECISION REQUIRED]**

The earlier capacity table presented independent bands. It is replaced by a derived model so that each number has a stated source. 100 million **registered** users does not mean 100 million simultaneous users.

**Assumptions (not measured, not approved):**

| Input | Baseline | High-intensity | Note |
|---|---|---|---|
| MAU / registered | 20% | 20% | proportion of registered accounts active monthly |
| DAU / MAU | 25% | 25% | proportion active daily |
| Peak concurrent / DAU | 3% | 3% | single consistent simultaneity ratio (previous table varied 8–33%; that inconsistency is removed) |
| Requests / DAU / day | 40 | 200 | interactive and background API calls per active day |
| Peak-to-average multiplier | 4× | 6× | applied to average RPS |
| Write share of requests | 15% | 25% | rest are cached/read operations |
| DB write amplification | 1.2× | 1.2× | domain write plus audit/idempotency record |
| Jobs / second | 5% of peak RPS | 5% of peak RPS | background work generated by requests |
| Concurrent comms/AI streams | 0.1% of peak concurrent users | 0.1% | long-lived sessions, not requests |
| Average response payload | 8 KB | 8 KB | p95 assumed 64 KB |

**Formulas:**
- `MAU = 0.20 × registered`
- `DAU = 0.25 × MAU = 0.05 × registered`
- `peak_concurrent_users = 0.03 × DAU`
- `average_RPS = requests_per_DAU_per_day × DAU / 86,400`
- `peak_RPS = average_RPS × peak_multiplier`
- `write_RPS = peak_RPS × write_share`
- `DB_TPS = write_RPS × 1.2`
- `jobs_per_second = 0.05 × peak_RPS`
- `concurrent_streams = 0.001 × peak_concurrent_users`

**Derived scenarios (baseline → high-intensity):**

| Dimension | Pilot (10k registered) | Early (1M) | Growth (20M) | Scale (60M) | 100M objective |
|---|---|---|---|---|---|
| MAU | 2,000 | 200,000 | 4,000,000 | 12,000,000 | 20,000,000 |
| DAU | 500 | 50,000 | 1,000,000 | 3,000,000 | 5,000,000 |
| Peak concurrent users | 15 | 1,500 | 30,000 | 90,000 | 150,000 |
| Peak RPS | 1 → 7 | 93 → 694 | 1,850 → 13,900 | 5,600 → 41,700 | 9,300 → 69,400 |
| DB TPS | ~1 → 2 | 17 → 208 | 333 → 4,170 | 1,000 → 12,500 | 1,670 → 20,800 |
| Jobs/second | ~0.1 → 0.3 | 5 → 35 | 93 → 694 | 280 → 2,080 | 460 → 3,470 |
| Concurrent streams | <1 → <1 | 2 → 2 | 30 → 30 | 90 → 90 | 150 → 150 |
| Peak network (8 KB avg) | <1 Mbps | ~6 → 43 Mbps | ~120 → 890 Mbps | ~360 Mbps → 2.7 Gbps | ~600 Mbps → 4.4 Gbps |

These are **derived planning bands, not established capacity**. They are far lower than the earlier underived "100k–1M RPS" figure; that figure was arbitrary and is withdrawn. At the high-intensity 100M scenario, peak egress alone reaches several Gbps, which materially affects cost (§18.3). The model must be replaced with measured work profiles before infrastructure is committed; **P1-D24** decides whether these assumptions are accepted.

### 18.3 Infrastructure cost model **[PROPOSED calculation model; every figure PENDING]**

**Currency:** USD. **Pricing date/assumptions:** no vendor price list was obtained, quoted or verified during this documentation pass. Published list prices may be used later, but **no price is asserted here**. Every monetary result is therefore marked **PENDING**. This section provides quantities and a calculation model, not a budget approval.

**Calculation model:** `monthly_cost = Σ (quantity × verified_unit_price) + communications_consumption + AI_consumption + egress + monitoring`. Unit prices must be verified from published sources or formal quotations before any figure is presented as an estimate.

| Stage | App instances | DB profile | Cache | Storage (proposed) | Peak egress (from §18.2) | Monitoring | Communications / AI |
|---|---|---|---|---|---|---|---|
| Controlled pilot | 1–2 small | 1 small managed DB, PITR | 1 small Redis | <50 GB | <1 Mbps | Basic dashboards | None in Phase 1 |
| Early production | 2–5 | Managed DB + read replica candidate | 1 Redis | 50–500 GB | 6–43 Mbps | Retained metrics/logs | Later phases |
| Growth | 5–20, autoscaling | Managed DB + replicas, partitioning triggers | Redis cluster | 0.5–5 TB | 120–890 Mbps | Full tracing | AI/comms from Phase 3–5 |
| Scale | 20–100, multi-AZ | Sharded/partitioned, multi-AZ | Redis cluster | 5–50 TB | 0.36–2.7 Gbps | Full tracing + RUM | Per-business budgets active |
| 100M objective | Region-sharded fleets | Multi-region, tiered storage | Distributed cache | 50 TB+ | 0.6–4.4 Gbps | Full observability | Dominates spend |

**Cost categories and formulas:**
- `compute = app_instances × instance_hours × verified_instance_price`
- `database = (primary + replicas) × verified_db_price + backup_storage × verified_storage_price`
- `storage = GB × verified_storage_price`
- `egress_GB_per_month = peak_RPS × payload_bytes × 86,400 × 30 / 1e9`, then `egress_cost = egress_GB_per_month × verified_egress_price_per_GB` (N-07). Units: RPS × bytes/response × seconds/day × days/month ÷ 1,000,000,000 bytes/GB. This is a deliberately conservative upper bound assuming peak RPS is sustained throughout each day; a peak-duration duty factor must be applied once measured by P1-D24. §18.2 shows up to ~4.4 Gbps at 100M high-intensity.
- `monitoring = retained_GB × verified_observability_price`
- `communications = messages/minutes × verified_provider_price` — **no Nigerian provider is selected; values pending** (architecture §14.6)
- `AI = input_tokens × price_in + output_tokens × price_out` — token rates are defined in §18.6; no provider or price is approved.
- `scaling_cost = autoscaling headroom × verified_price`; growth is staged so launch does not pay for 100M capacity.

**Cost controls (apply at every stage):** model routing to cheaper tiers; prompt/response caching with tenant-safe keys; per-business budgets and hard caps (arch §22.3); zero-egress storage candidates; autoscaling down; retention limits; no always-on GPU; deferred analytics and broker. **No budget amount or vendor selection is approved by this model.** P1-D24 decides the workload assumptions; P1-D01/D03/D14 decide hosting, database and observability; architecture D-028 decides AI budgets.

### 18.4 Required design capabilities

The architecture must support: horizontal scaling of stateless services; load balancing; autoscaling; database connection pooling; read replicas; appropriate partitioning; distributed caching; background processing with controlled queues; backpressure; rate limiting; idempotent processing; circuit breakers and timeouts; graceful degradation; disaster recovery; and multi-region readiness where justified.

```mermaid
graph LR
    G["Controlled pilot<br/>stateless API + single DB"] --> E["Early production<br/>horizontal API + PITR + CDN"]
    E --> R["Growth<br/>read replicas + pooling + Redis cluster"]
    R --> S["Scale<br/>partitioning + dedicated workers + multi-AZ"]
    S --> M["100M objective<br/>multi-region + sharding + tiered storage"]
```

### 18.5 Initial versus later capabilities **[IMPORTANT]**

Introduce complexity only when measured demand justifies it.

| Capability | Phase 1 / initial | Introduce later when measured |
|---|---|---|
| Stateless horizontal API | Required | More instances via autoscaling |
| Connection pooling | Required | Tune pool sizes per tenant |
| Rate limiting and quotas | Required | Per-business adaptive limits |
| Bounded queues, retries, DLQ | Required | Priority queues and dedicated brokers |
| Read replicas | Not required initially | Reporting latency or primary contention |
| Table partitioning | Not required initially | Table size/scan thresholds (arch §18.3) |
| Distributed cache | Single Redis initially | Redis cluster / sharding |
| Multi-region | Not initially | Residency or latency evidence |
| Sharding / db-per-business | Not initially | Regulatory or scale decision (arch D-039) |
| Dedicated broker | Not initially | Event volume/consumer triggers (arch §16.3) |

No Phase 1 design may be justified by claiming current support for 100M users. The objective is satisfied by an evolution path, not by present capacity.

### 18.6 AI and communications workload model **[PROPOSED; P1-D24 DECISION REQUIRED]**

AI and communications are **not deployed in Phase 1** (§1.3). This model defines later-phase capacity inputs separately from ordinary API RPS, because model cost and streaming concurrency do not scale with REST traffic.

| Dimension | Model / formula | Phase 1 status |
|---|---|---|
| Concurrent AI sessions | Derived from §18.2 concurrent streams (0.1% of peak concurrent users); hard per-business cap | Foundation only; no sessions |
| Input tokens / request | Proposed planning band: 2k–16k tokens, by task | Not applicable |
| Output tokens / request | Proposed planning band: 0.5k–4k tokens | Not applicable |
| Tokens/second | `concurrent_AI_sessions × (input+output tokens) / mean_response_seconds` | Not applicable |
| Model tiers | Cheap tier for classification/summary, strong tier for reasoning (arch §10.2) | Not selected |
| Provider rate limits | Must be recorded per chosen provider; no provider approved | Unknown — P1-D24/arch D-028 |
| Voice/streaming sessions | From §18.2 concurrent streams; each holds a WebSocket/media connection | Not applicable |
| Concurrent connections | capped by admission control and per-business quotas (§19.2) | Foundation only |
| Queue limits | bounded per business and priority class; DLQ on overflow | Foundation implemented in §19; AI queues later |
| AI request cost | `(input_tokens × price_in) + (output_tokens × price_out)`; prices unverified, **PENDING** | No budget approved |
| Per-business spending limit | hard cap with soft warning threshold (arch §22.3); values pending | Designed, not configured |

This model exists so that Phase 3 gateway selection and architecture decision D-028 have a workload basis. It does not approve AI providers, prices or budgets. Voice and telephony provider validation remains an implementation gate (arch §14.6).

---

## 19. Controlled execution and server protection **[MANDATORY]**

### 19.1 Principle

The platform must not execute every incoming request or background task simultaneously. Capacity is bounded at every entry point, and overload is handled deliberately.

### 19.2 Controls

| Control | Requirement |
|---|---|
| Bounded worker concurrency | Fixed maximum workers per queue and per business; no unbounded fan-out |
| Queue limits | Maximum queue depth per class and per business; overflow rejected or shed by priority |
| Priority queues — Phase 1 | Critical: authentication, health, tenant resolution and essential business access. Then interactive reads, then routine background, then bulk reports. **Approvals are not a Phase 1 class** (AUDIT-29) |
| Request timeouts | Connect/read/total timeouts per endpoint class; long-running work moved to queues, never held open indefinitely |
| Retry limits | Maximum attempts with exponential backoff and jitter; no blind retries of non-idempotent operations |
| Dead-letter handling | Failed jobs move to DLQ with reason, actor, tenant and correlation ID; alerting and replay under control |
| Per-business/per-user quotas | Request, job and resource quotas enforced server-side; clients cannot raise their own limits |
| Admission control | Token/leaky-bucket limits, concurrency caps and bulkheads before work enters the system |
| Traffic shedding | Under overload, shed low-priority work first with 429/503 and `Retry-After`; never shed auth, tenant access or critical journeys |
| Retry-storm protection | Jitter, circuit breakers, server-provided backoff hints and idempotency keys |
| Resource isolation — mechanism (AUDIT-19) | Per-business fair queue partition with weighted scheduling in the `jobs` module; per-business semaphore for in-flight requests; per-business maximum DB pool checkout; explicit contention test that saturates business A and verifies business B's critical path is unaffected |
| Fault isolation | Timeouts, bulkheads and circuit breakers prevent one module failure cascading |
| Graceful degradation | Non-essential features disabled under pressure; core read/auth paths preserved |

```mermaid
graph TB
    REQ["Incoming request / job"] --> ADM["Admission control<br/>quota + concurrency + priority"]
    ADM -->|accepted| Q["Bounded priority queue"]
    ADM -->|overload| SHED["Shed low-priority<br/>429 / 503 + Retry-After"]
    Q --> W["Bounded workers<br/>per business + per class"]
    W --> T["Timeout + retry with jitter"]
    T --> DLQ["Dead-letter on exhaustion"]
    T --> SVC["Domain service<br/>idempotent execution"]
    CRIT["Auth / tenant / essential access"] -.->|protected priority| ADM
```

### 19.3 User feedback

Users must receive clear states: **processing**, **queued**, **delayed**, **temporarily unavailable**, with an estimated wait where known and a retry instruction. Silent hangs are a defect. Bulk/report operations must expose progress and cancellation.

### 19.4 Phase 1 application

Phase 1 implements the foundation: bounded concurrency, queue depth limits, timeouts, retry/backoff policies, DLQ, quotas, admission control, basic priority classes and per-business isolation. Advanced adaptive limiting and dedicated brokers are later capabilities (§18.5). Approval-workflow priority classes are introduced at **Phase 6**, not Phase 1 (§1.3); the Phase 1 critical class covers only authentication, health and essential business access. Contention testing for the per-business semaphore, weighted queue and pool limits is specified in **§12.13** and required at Stage 6; its latency threshold depends on P1-D23 and remains pending until that budget is accepted.

---

## 20. Page performance **[MANDATORY BUDGETS; TARGETS NOT VERIFIED]**

### 20.1 Proposed budgets

| Metric | Target | Exact definition | Conditions |
|---|---|---|---|
| Largest Contentful Paint (LCP) | ≤2.5 s | Time from navigation start until the largest visible content element is rendered (primary loading metric) | Defined device/network/geography profile (§20.2) |
| First Contentful Paint (FCP) | ≤1.8 s | Time from navigation start until the first text/image content is rendered | Same profile; secondary metric |
| Interaction to Next Paint (INP) | ≤200 ms | Worst observed interaction latency across the page session | Same profile, interactive state |
| Cumulative Layout Shift (CLS) | ≤0.1 | Sum of unexpected layout shift scores during the page session | Same profile |
| Cached/read API p95 | ≤300 ms | 95th-percentile server response time for cached/read endpoints | Under §18.2 load profile and concurrency |

The earlier overlapping "initial page load <2 s" target is **withdrawn** (AUDIT-11): it had no defined metric and conflicted with LCP. LCP is now the single primary loading metric; FCP is secondary. Budgets are **[RECOMMENDED]** and acceptance is **[DECISION REQUIRED — P1-D23]**; none has been measured.

### 20.2 Measurement profile **[PROPOSED]**

- desktop: standard corporate laptop, wired broadband;
- mobile: mid-range Android device, 4 GB RAM;
- network profiles (AUDIT-30): **synthetic test assumptions**, not cited Nigerian statistics — no external network data was obtained or verified in this documentation pass. Profile A "LTE-like": 150 ms RTT, 5 Mbps down / 2 Mbps up, 0% packet loss. Profile B "congested 3G-like": 300 ms RTT, 1 Mbps down / 0.5 Mbps up, 2% packet loss. Both are deliberately fixed and reproducible; they must be replaced with measured Nigerian network data before any claim about real-world performance.
- geography: measured from Lagos and from the selected hosting region; region is undecided (P1-D01);
- laboratory tests in Phase 1/2. **Real-user monitoring (RUM) is prepared only**: Phase 1 adds instrumentation and dashboards; **no production RUM evidence exists or is claimed**, because production deployment is out of scope (§1.3, §11.1). RUM data collection begins only after separately authorised deployment.

The profile must be fixed under **P1-D23** before pass/fail is meaningful.

### 20.3 Techniques

Code splitting by route and feature; lazy loading of non-critical modules; image optimisation (responsive formats and sizes); CDN delivery of static assets; browser caching with versioned asset hashing; API caching with **tenant-safe keys** (arch §10.7); database query optimisation and indexes; minimal JavaScript bundles; efficient rendering with virtualisation for long lists; pagination for all large datasets; batching/de-duplication of requests; avoidance of unnecessary network round-trips; RUM dashboards and alerts.

Performance work must not weaken tenant isolation: no cache key omits `business_id`, and no offline store contains business data (arch §5.7). The **ordinary API cache key and invalidation policy are defined in §9.6** (business identity, subject/grant or policy version, locale, route+query); the earlier reference to the AI-specific key composition was removed by the correction pass (AUDIT-13). No cache behaviour is implemented or verified.

---

## 21. Load and stress testing **[SPECIFICATION; NOT EXECUTED]**

### 21.1 Staged strategy

| Test | Objective | Setup | Proposed pass/fail | Evidence |
|---|---|---|---|---|
| Unit/integration | Correctness of module behaviour | Per-module isolated suites | All tests pass; no cross-module dependency | CI report |
| Load | Behaviour under expected traffic | Ramp to defined RPS for sustained period | p95 ≤300 ms for read APIs; error rate below approved threshold | Latency/throughput graphs |
| Stress | Behaviour beyond expected traffic | Increase until saturation | Graceful degradation; no data loss; no auth failure | Saturation report |
| Spike | Sudden traffic burst | Instant large increase | Admission control works; queues bounded; no crash | Spike graphs |
| Soak | Stability over time | Steady load for extended period | No memory leak, no connection leak, no queue drift | Resource trends |
| Queue saturation | Bounded queues and DLQ behaviour | Fill queues past limit | Low-priority shed; DLQ correct; no unbounded growth | Queue metrics |
| DB connection exhaustion | Pool protection | Exhaust pool deliberately | Fail closed, timeouts, no cross-tenant leakage | DB metrics |
| Cache failure | Redis unavailable | Stop cache/denylist | Privileged actions fail closed; L1 reads only under documented degraded mode | Failure logs |
| Dependency outage | IdP/DB/ext service down | Disable dependency | Circuit breakers, timeouts, clear user feedback | Outage report |
| Recovery | Return to normal | Restore dependency | Automatic recovery within target; no duplicate side effects | Recovery report |

### 21.2 Reporting requirements

Each test records: plan version, environment specification, hardware, network profile, data volume, scenario parameters, p50/p95/p99 latency, throughput, error rate, saturation, resource utilisation, deviations, root causes of failures, and owner sign-off. Results are retained as evidence, not described verbally.

**Reproducible synthetic datasets (AUDIT-22):** all load, RLS and isolation tests use a defined seed manifest:

| Test class | Tenant count | Records per tenant | Distribution |
|---|---|---|---|
| Cross-business access (§12.3) | 2 (A, B) | 100 identity/membership/grant records each | Equal; membership only in A |
| RLS/pooling (§12.5) | 3 (A, B, C) | 500 tenant-audit and membership rows each | Equal; alternating request sequence |
| Admin escalation (§12.4) | 1 | 50 grants, 2 approver subjects | One requester, one approver |
| Load baseline (§21.1) | 10 | 1,000 records each | 80% reads / 20% writes; payload 8 KB avg |
| Stress/spike (§21.1) | 10 | 10,000 records each | Skewed: tenant A receives 60% of traffic |
| Soak (§21.1) | 10 | 1,000 records each | Uniform over the test duration |
| Queue saturation (§21.1) | 3 | 500 jobs each | Weighted priority mix |
| PWA offline (§12.9) | 2 | 20 non-sensitive drafts | No business records stored offline |

Seed manifests, tenant IDs and record counts are retained with test evidence. Synthetic data only; no Ona data (§27.1, arch §37.2).

### 21.3 Capacity evidence gate **[IMPLEMENTATION GATE]**

The platform must **not** be described as supporting 100 million registered users until appropriate capacity tests and infrastructure evidence exist at the relevant scale. Phase 1 executes only the baseline tests listed in **§21.1** under the measurement profile in §20.2; the 100M scenario remains a future objective (§18.1).

---

## 22. Cost and capacity management **[MANDATORY]**

### 22.1 Growth-stage cost model

| Stage | Indicative scale | Cost profile | Primary cost controls |
|---|---|---|---|
| Controlled deployment | Phase 1–2, synthetic data | Engineering-dominated; minimal cloud spend | Single deployment, small DB, no replicas |
| Early production | Phase 3–5 | Managed services; moderate DB/observability | Autoscaling down, caching, per-business quotas |
| Growth | Phase 6–8 | Replicas, cache cluster, more workers | Query optimisation, partitioning triggers, retention |
| Scale | Phase 9–10 | Multi-AZ, dedicated workers, higher egress | Reserved capacity, tiered storage, budget alerts |
| 100M objective | Future | Data gravity, egress, AI and comms dominate | Model routing, showback, archiving, multi-region economics |

### 22.2 Principles

- avoid an unnecessarily expensive launch design;
- grow by adding capacity to the same modular architecture, not by rewriting;
- scale stateless services horizontally before scaling the database vertically;
- use caching, read replicas and partitioning only when triggers are measured (§18.5);
- enforce per-business budgets and showback (arch §22.3);
- keep financial and model spend visible and capped.

### 22.3 Owner decisions affecting cost

Hosting model (arch D-033), database hosting/physical isolation (D-039), observability mode (D-050), secrets manager (D-051), AI budget ceiling (D-028), and the workload ratios in §18.2 (**P1-D24**). Cost figures remain **PENDING** until verified unit prices exist (§18.3). None is resolved here.

### 22.4 Git workflow, review and milestone conventions **[RECOMMENDED; AUDIT-28]**

Consistent with AGENTS.md §3 (meaningful Git commits, inspect before modify, small reviewable changes, tests before completion):

- short-lived branches per Stage (§13) with descriptive names; no direct commits to the protected main branch;
- pull requests are small and independently reviewable, mapped to a single Stage deliverable where possible;
- required review: at least one reviewer other than the author; security-sensitive modules (identity, tenancy, policy, persistence, audit) require a second reviewer;
- commit messages follow a consistent conventional format with Stage reference; each Stage ends with a recorded milestone commit;
- CI must pass boundary/cycle checks (§17.6), unit/integration/permission tests and the §12 security suite before merge;
- no secrets, credentials or production data in commits; secret scanning runs in CI;
- approval gates in §15 (Phase 1 decisions) and architecture §30/§35 are recorded in the PR description before the related Stage begins.
Tooling selection (git hosting, CI product) follows **P1-D25**; no tool is approved here.

---

## 23. Correction disposition matrix (AUDIT-01–AUDIT-30)

Status values: **CORRECTED IN SPECIFICATION** (design/wording corrected; not implemented or tested), **PARTIALLY CORRECTED** (direction set, values or evidence outstanding), **DECISION REQUIRED** (owner action needed), **IMPLEMENTATION EVIDENCE REQUIRED** (tests/configuration must be executed). No finding is marked RESOLVED merely because wording changed.

| Finding ID | Severity | Affected section (v1.0) | Correction made | Revised section | Remaining owner decision | Implementation blocker status |
|---|---|---|---|---|---|---|
| AUDIT-01 | CRITICAL | §5.2, §5.3, §5.4, §7.3 | Split `tenant_audit_event` and `platform_audit_event`; separate roles; INSERT-only grants; DB-level UPDATE/DELETE denial | §5.2, §5.3, §5.4, §12.5, §13 Stage 2 | **P1-D26** | CORRECTED IN SPECIFICATION; DECISION REQUIRED; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-02 | HIGH | §9.2, §4.2, §19.2 | Two-stage rate limiting: coarse pre-auth, authoritative post-auth keyed by subject/business/client; protected paths | §9.2, §19.2, §13 Stage 6 | P1-D19 | CORRECTED IN SPECIFICATION; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-03 | HIGH | §4.2, §4.6, §5.2 | Durable `revocation_event`, session/grant versions, Redis rebuild, fail-closed recovery, Redis-loss test | §4.2, §5.2, §12.7, §13 Stage 3 | P1-D07 | CORRECTED IN SPECIFICATION; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-04 | HIGH | §4.4, §7.2, §10.1 | Explicit role→permit matrix with ceilings, prohibited scopes, granting restrictions, inheritance, approval | §4.4, §13 Stage 5 | P1-D10, P1-D11 | CORRECTED IN SPECIFICATION; DECISION REQUIRED |
| AUDIT-05 | HIGH | §18.2, §18.4 | Derived capacity model with assumptions, formulas and baseline/high-intensity bands | §18.2 | **P1-D24** | CORRECTED IN SPECIFICATION; DECISION REQUIRED; no capacity claim |
| AUDIT-06 | HIGH | §18.2, §10.3, §1.3 | Separate AI/comms workload model with tokens, tiers, limits, cost formula and phase attribution | §18.6 | **P1-D24**, arch D-028 | CORRECTED IN SPECIFICATION; DECISION REQUIRED |
| AUDIT-07 | HIGH | §18.3, §22.1, §22.3 | Stage-based cost calculation model with quantities, currency and PENDING figures | §18.3, §22.3 | P1-D24, P1-D01, P1-D03, P1-D14 | PARTIALLY CORRECTED; DECISION REQUIRED; figures PENDING |
| AUDIT-08 | MEDIUM | §2.1, §2.2, §5.2, §19.2, §19.4 | Added `jobs` module and worker component with bounded concurrency, priority, DLQ | §2.1, §2.2, §13 Stage 6 | P1-D15 | CORRECTED IN SPECIFICATION |
| AUDIT-09 | MEDIUM | §5.2, §15 P1-D15 | `job_outbox` marked conditional on P1-D15; no broker assumption | §5.2 | P1-D15 | CORRECTED IN SPECIFICATION; DECISION REQUIRED |
| AUDIT-10 | MEDIUM | §20.2 vs §1.3, §11.1 | RUM instrumentation prepared in Phase 1; evidence only after authorised deployment | §20.2 | P1-D23 | CORRECTED IN SPECIFICATION |
| AUDIT-11 | MEDIUM | §20.1 | LCP primary, FCP secondary; undefined "initial page load" target withdrawn; exact definitions added | §20.1 | P1-D23 | CORRECTED IN SPECIFICATION; DECISION REQUIRED |
| AUDIT-12 | MEDIUM | §20.1, §20.2, §15 | P1-D23 added for budget/profile acceptance | §15, §20 | **P1-D23** | DECISION REQUIRED; blocks Stage 9/10 |
| AUDIT-13 | MEDIUM | §20.3, arch §10.7, §4.2 | Ordinary API cache key (business_id, subject/grant version, policy version, locale, route+query) and invalidation | §9.6, §20.3 | **P1-D27** | CORRECTED IN SPECIFICATION; DECISION REQUIRED |
| AUDIT-14 | MEDIUM | §13 Stage 1, §15 P1-D21 | Stage 1 acceptance limited to Stage 1 decisions; P1-D21 moved to Stage 10 | §13 Stage 1 | P1-D21 (Stage 10 only) | CORRECTED IN SPECIFICATION |
| AUDIT-15 | MEDIUM | §12.5 | Explicit cross-tenant INSERT/UPDATE/DELETE and missing-WITH-CHECK cases | §12.5, §13 Stage 2 | — | CORRECTED IN SPECIFICATION; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-16 | MEDIUM | §3.1, §4.1, P1-D08 | Subject-first provisioning order; grant only after subject link; P1-D08 assigned consistently to Stage 3 (N-05) | §3.1, §13 Stage 3 and Stage 4 | P1-D08 | CORRECTED IN SPECIFICATION; DECISION REQUIRED |
| AUDIT-17 | MEDIUM | §4.1 vs arch §8.9 | Signature, replay, timestamp, authenticity and failure handling carried forward | §4.1, §12.7, §13 Stage 3 | P1-D02 | CORRECTED IN SPECIFICATION; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-18 | MEDIUM | §10.3, arch §10.10 | Gateway cache must use full key or be disabled | §10.3 | arch D-042 (Phase 3) | CORRECTED IN SPECIFICATION |
| AUDIT-19 | MEDIUM | §19.2 | Concrete per-business semaphore, weighted queue, pool limits and contention test | §19.2, §19.4 | — | CORRECTED IN SPECIFICATION; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-20 | MEDIUM | §15, §22.3 | P1-D24 added to decision register | §15, §22.3 | **P1-D24** | DECISION REQUIRED |
| AUDIT-21 | MEDIUM | §2.1, §17.6, §15 | P1-D25 added; §17.6 gate references it | §15, §17.6 | **P1-D25** | DECISION REQUIRED; blocks Stage 6 gate |
| AUDIT-22 | MEDIUM | §21.1, §21.2 | Reproducible synthetic datasets with tenant counts, records and distribution | §21.2 | — | CORRECTED IN SPECIFICATION; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-23 | LOW | §16 item 4 | Cross-reference changed to arch §34; later-phase matrices identified | §16 | — | CORRECTED IN SPECIFICATION |
| AUDIT-24 | LOW | §12.1, §12.2 | Uniform test matrix format defined | §12.0 | — | CORRECTED IN SPECIFICATION |
| AUDIT-25 | LOW | §18.4 | Non-English text removed | §18.4 | — | CORRECTED IN SPECIFICATION |
| AUDIT-26 | LOW | §17.0, P1-D22 | Option C preserved as APPROVED; alternatives not invented | §17.0, §15 P1-D22 | P1-D22 already approved | CORRECTED IN SPECIFICATION; owner confirmation noted |
| AUDIT-27 | IMPROVEMENT | §5.6, §12.10 | Backup encryption, key rotation and purge/decommission verification added | §5.6, §12.10 | — | CORRECTED IN SPECIFICATION; IMPLEMENTATION EVIDENCE REQUIRED |
| AUDIT-28 | IMPROVEMENT | §22.2, AGENTS.md §3 | Git branching, review, commit and milestone conventions added | §22.4 | P1-D25 (tooling) | CORRECTED IN SPECIFICATION |
| AUDIT-29 | IMPROVEMENT | §7.2, §19.2 | Phase 1 priority classes separated from Phase 6 approval classes | §19.2, §19.4 | — | CORRECTED IN SPECIFICATION |
| AUDIT-30 | IMPROVEMENT | §20.2 | Fixed reproducible synthetic network profiles; no external statistics claimed | §20.2 | P1-D23 | CORRECTED IN SPECIFICATION |

## 24. Final consistency review (v1.2)

Checked against the approved Architecture v0.3 and Project Charter:

- **Multi-business isolation:** preserved. Tenant tables use FORCE RLS, `USING`/`WITH CHECK`, `SET LOCAL`, fail-closed context (§5.3); tenant and platform audit are separated (§5.2) and no `BYPASSRLS` role is used.
- **L1–L4 governance:** §4.4 maps every role explicitly to L1–L4; "Administrative" removed; business roles cannot grant above their level or platform/group grants.
- **Audit separation:** tenant/platform stores, separate writer/reader roles, DB-level INSERT-only enforcement (§5.2, §5.4).
- **Persistent revocation:** authoritative `revocation_event`, grant/session versions, Redis rebuild, fail-closed recovery (§4.2).
- **Tenant-safe caching:** §9.6 ordinary API cache key; §10.3 gateway cache disabled if key cannot be guaranteed.
- **AI gateway restrictions:** Phase 1 does not implement AI; reserved boundaries preserved (§10.3).
- **PWA:** mandatory desktop/tablet/installable mobile PWA retained (§6.1–§6.5), offline restrictions unchanged (§6.5).
- **Code organisation:** Option C remains APPROVED (P1-D22); 100–300 line guidance unchanged (§17.0, §17.5).
- **100M-user objective:** derived model (§18.2) distinguishes registered, MAU, DAU, concurrency, RPS, DB TPS, jobs and streams; §18.6 covers AI/comms; no capacity claim is made.
- **Performance requirements:** LCP/FCP/INP/CLS/API p95 defined; measurement profile explicit and synthetic (§20).
- **Cost modelling:** calculation model with PENDING figures (§18.3); no vendor price invented.
- **Audit writing:** single secure route through the `audit` module; tenant/platform separation and DB-level UPDATE/DELETE denial preserved; failure denies or holds the triggering action (§2.1, §2.3, §5.2, §5.4, §9.2, §12.12).
- **Cache reconstruction and keys:** caches are derived only; authoritative sources are defined (§4.2, §9.6); API cache key is conjunctive and distinct from AI cache key (N-03, N-04).
- **Contention test:** §12.13 defines setup, behaviour, failure conditions and evidence; latency threshold pending P1-D23.
- **Stage dependencies:** P1-D08 assigned consistently to Stage 3 (§3.1, §13 Stage 3/4, §13.1); no stage depends on a later-stage approval.
- **Contradictions identified by the second audit (N-14):** N-01 (gateway shown writing audit directly to PostgreSQL, contradicting §5.4 writer roles) and N-02 (§19.2 diagram classifying approval as a Phase 1 critical class) were present in v1.1 and are explicitly recorded here. In v1.2, N-01 is corrected through the sole audit-writing route in §2.1, §2.2, §2.3, §5.2, §5.4 and §9.2, and N-02 is corrected in the §19.2 diagram. Earlier contradictions (mixed audit table, rate-limit ordering, revocation-as-Redis-only, "Administrative" role label, underived capacity bands, overlapping page-load metric) were removed in v1.1. No further contradiction was identified during the v1.2 correction pass; this statement is subject to the focused final verification audit.

## 25. Change record v1.2 and N-01–N-14 disposition

### 25.1 Change record

Version 1.1 → 1.2 applied the second independent audit corrections:

1. Header, §0: v1.2 status, second audit input, corrected section references (§23–§25).
2. N-01: §2.1 audit module as sole writer; §2.2 gateway label and `GW → AUD` edge; §2.3 sequence routed through the audit module with failure behaviour; §5.2 single writing route and evidence; §5.4 explicit `audit_reader` tenant SELECT under RLS; §9.2 middleware step 10; new §12.12 audit-writing failure test.
3. N-02: §19.2 Mermaid critical class renamed "Auth / tenant / essential access"; approvals remain Phase 6 only (§1.3, §19.4).
4. N-03: §4.2 authoritative cache-reconstruction sources; new `idempotency_record` table in §5.2; §9.6 reconstruction behaviour; fail-closed rule.
5. N-04: §9.6 conjunctive key (`business_id + subject_id + grant_version + policy_version + locale + route/query`), purge as backstop, distinction from AI cache key.
6. N-05: P1-D08 assigned to Stage 3 in §3.1, §13 Stage 3, §13 Stage 4, §13.1 and §23; decision left unresolved.
7. N-06: new §12.13 contention test with setup, workload, expected behaviour, failure conditions, evidence; latency threshold pending P1-D23; §19.4 and §13 Stage 6 reference it.
8. N-07: §18.3 dimensionally explicit egress formula with unit conversion and conservative peak assumption.
9. N-08: §21.3 corrected to §21.1.
10. N-09: §8.4 corrected to §12.11.
11. N-10: sections renumbered §24→§23, §25→§24, new §25 change record; §26 retained; cross-references updated.
12. N-11: §2.2 gateway relabelled "coarse pre-auth limit only"; `QUOTA` node and note added.
13. N-12: §13 Stage 2 dependencies include P1-D26 and D-019.
14. N-13: §12.1 positive login pass criterion added.
15. N-14: §24 accurately records the N-01/N-02 contradictions and their v1.2 corrections.

### 25.2 N-01–N-14 disposition

| Finding | Severity | Disposition in v1.2 | Remaining decision / evidence |
|---|---|---|---|
| N-01 | HIGH | CORRECTED IN DESIGN — single audit-writing route across §2.1–§2.3, §5.2, §5.4, §9.2; §12.12 test defined | P1-D26; execute §12.12; DB privilege evidence |
| N-02 | MEDIUM | CORRECTED IN DESIGN — §19.2 diagram label fixed; approvals remain Phase 6 | Re-check diagram in final verification audit |
| N-03 | MEDIUM | CORRECTED IN DESIGN — authoritative sources defined; `idempotency_record` added; fail-closed reconstruction | P1-D19; execute cache-loss recovery test |
| N-04 | MEDIUM | CORRECTED IN DESIGN — conjunctive key; purge is backstop; AI/API distinction preserved | P1-D27; execute cache isolation tests |
| N-05 | MEDIUM | CORRECTED IN DESIGN — P1-D08 consistently Stage 3 | P1-D08 remains DECISION REQUIRED |
| N-06 | MEDIUM | CORRECTED IN DESIGN — §12.13 test with measurable behaviour and evidence | P1-D23 for latency threshold; execute contest test |
| N-07 | LOW | CORRECTED IN DESIGN — explicit units and byte/GB conversion | P1-D24 for measured peak duration |
| N-08 | LOW | CORRECTED IN DESIGN — §21.3 references §21.1 | — |
| N-09 | LOW | CORRECTED IN DESIGN — §8.4 references §12.11 | — |
| N-10 | LOW | CORRECTED IN DESIGN — continuous §23–§26 numbering | — |
| N-11 | LOW | CORRECTED IN DESIGN — gateway diagram label and QUOTA node | P1-D19 for quota values |
| N-12 | LOW | CORRECTED IN DESIGN — Stage 2 dependency list completed | P1-D26, D-019 |
| N-13 | LOW | CORRECTED IN DESIGN — positive login criterion added | — |
| N-14 | LOW | CORRECTED IN DESIGN — §24 records contradictions and corrections | Focused final verification audit |

No finding is marked RESOLVED by wording alone. No control is implemented or tested.

## 26. Document control

- This specification is a **Phase 1 engineering plan**, not working software.
- It does not modify the approved architecture, charter or development instructions.
- It does not authorise implementation, package installation, migrations, servers, external services, production Ona connections or financial transactions.
- It must be reviewed and approved separately under architecture §37.4 before Phase 1 begins.
- No technology or provider is approved by appearing in §14, §15 or §23.
- All findings are recorded as corrections/evidence requirements; none is marked RESOLVED, and no test result is claimed.
