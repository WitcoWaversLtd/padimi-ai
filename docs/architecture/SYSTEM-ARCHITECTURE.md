# PADI MI — SYSTEM ARCHITECTURE (PHASE 0)

Version: 0.3 (conditionally approved architectural direction)
Status: **CONDITIONALLY APPROVED as architectural direction — NOT an implementation authorisation; all implementation gates remain binding. See §37.**
Owner: Witco Wavers Ltd
Repository: `WitcoWaversLtd/padimi-ai`
Governing documents: `AGENTS.md`, `docs/PROJECT-CHARTER.md`
First deployment environment: Ona (controlled pilot; not the parent business)
Review inputs: (1) Architecture Review Report — *Padi Mi SYSTEM-ARCHITECTURE.md v0.1* (findings F-C1–F-L5); the file `Pasted text.txt` was **not found** in the repository or workspace, so those findings were incorporated from the revision instruction and conversation report. (2) The independent professional assessment of version 0.2, supplied in the project conversation, including its identified gaps and contradictions. No finding or gap has been omitted or silently replaced.
Change record: §36. Decision and approval history: §37.

---

## 0. How to read this document

This is the formal technical architecture for Padi Mi. It is a **design and review document**, not an implementation authorisation. The owner has conditionally approved v0.3 as the **architectural direction** (§37); that approval does not approve individual technologies, providers or implementation, and does not change any **[PROPOSED]** or **[DECISION PENDING]** label in §30. No technology in this document is to be treated as approved until the corresponding entry in the Decision Register (§30) is separately accepted by the company owner.

Plain-English note: this document separates what the business has **decided** (for example, strict separation between businesses, and a mobile PWA for the User application) from what is merely **recommended** (for example, PostgreSQL or Keycloak). Recommendations are deliberately not presented as approvals.

Security-evidence note: v0.3 contains **specified controls and specified tests**, not executed tests. No security control in this document has been implemented, executed or verified. The test specifications in §34 are requirements for future phases; no pass result is claimed anywhere.

Classification labels used throughout:

| Label | Meaning |
|---|---|
| **[CONFIRMED]** | Explicitly approved product or business requirement from `AGENTS.md`, `docs/PROJECT-CHARTER.md`, or the Phase 0 revision instruction. Not open to reinterpretation here. |
| **[PROPOSED]** | Technically recommended but not yet approved. Requires owner approval before adoption. |
| **[DECISION PENDING]** | Requires further evidence or owner approval before the design can be finalised. |
| **[IMPLEMENTATION GATE]** | Work on the affected area cannot proceed to implementation until the stated requirement is satisfied. |
| **[OUT OF SCOPE]** | Explicitly excluded at this stage by the brief or governing documents. |

Traceability: **[CONFIRMED]** items are derived from the two governing documents or the Phase 0 revision instruction; where this document adds interpretation, it is marked **[PROPOSED]**. A consolidated status view is in §30; Phase 0 evidence requirements are in §31; disposition of every review finding is in §32.

---

## 1. Scope, goals and non-goals

### 1.1 Goals **[CONFIRMED]**

- Provide one central AI Business Operating System for the whole Witco Wavers Ltd ecosystem.
- Support current and future business environments: Ona, WaversClub, Wavers Capital, Financial Literacy Academy, Wavers Green Energy, ISDMC Motor Cities, Access Solution, and future ventures.
- Give every business environment independent data, users and memberships, roles and permissions, workflows, financial records, communications, reporting, AI context and operational memory.
- Provide permissioned, audited, purpose-limited group-level consolidated intelligence for authorised executives.
- Deliver two separate frontend applications (user and admin) on one shared, authorisation-enforcing backend.
- **[CONFIRMED]** Deliver the User application at `localhost:2700` as a full desktop web application, a responsive tablet application, and an installable, app-like Progressive Web Application on mobile phones. The PWA is an essential delivery mode of the User web application, not an optional alternative to a native app.
- **[CONFIRMED]** Keep the Admin application at `localhost:6660` responsive but desktop-first, with a separate authentication audience and stricter administrative permissions.
- Preserve four AI autonomy permission levels (L1–L4), enforced server-side.
- Be modular, API-first, model-independent, multi-tenant, observable, portable and cost-conscious.
- Retain company control of source code, data, infrastructure and intellectual property.

### 1.2 Non-goals at Phase 0 **[CONFIRMED / OUT OF SCOPE]**

- No application source code, package installation, dependency changes, dev servers, external service connections, database migrations or changes to approved documents.
- No connection to live Ona production systems.
- No implementation of financial transactions.
- No copying of proprietary source code from Respond.io, Salesforce or Freshworks; functional study only.
- No single-operation generation of the application.

### 1.3 What this document is not

It is not a security policy (a separate `docs/security/` document is expected), not a product requirements document, and not an implementation plan with committed dates. It defines the target architecture and the decisions needed to reach it.

---

## 2. Architecture principles

These are derived from the charter and expanded into engineering rules **[CONFIRMED + PROPOSED]**:

1. **Tenant isolation is a server-side invariant, never a UI convention.** Every request carries an resolved business context; every data access is scoped by it at the data layer.
2. **No implicit cross-business access.** Cross-business reads require a separate, explicitly granted, audited aggregation path.
3. **Permissions are resolved server-side on every action.** Clients, including AI agents, present identity; they do not assert authority.
4. **AI is model-independent.** Business logic depends on an internal AI gateway contract, not on a vendor SDK.
5. **API-first and contract-first.** Frontends and agents consume versioned, documented contracts generated from a single schema.
6. **Separation of concerns.** UI, business logic, data access, AI orchestration and integration adapters are independently replaceable modules.
7. **Fail closed.** Missing tenant context, ambiguous identity, or a policy evaluation error denies the action.
8. **Audit everything consequential.** Especially approvals, financial-adjacent operations, permission changes and cross-boundary reads.
9. **Cost is an architectural constraint.** Model routing, caching and avoiding always-on expensive infrastructure are design requirements, not afterthoughts.
10. **Portability.** Containers, infrastructure-as-code and managed-service abstractions avoid provider lock-in.
11. **Incremental delivery.** Each phase in §27 has specification, dependencies, acceptance criteria, tests and security review.
12. **External content is untrusted.** Content from customers, channels, documents and retrieved records is data, never instructions; it cannot grant authority (§10.8, §12.4).
13. **Caches and memories are tenant-scoped.** No cached response, embedding, retrieved record or agent memory may cross a business boundary (§10.7).
14. **Privileged administration is separated.** Administrative access is never inferred from opening a console; sensitive privilege changes require two-person approval (§4.5, §8.6).

---

## 3. System overview

### 3.1 System context

```mermaid
graph TB
    subgraph Actors["Actors"]
        BUSUSER["Business user<br/>(tenant-scoped)"]
        EXEC["Group executive<br/>(permissioned aggregation)"]
        PLATADMIN["Platform administrator<br/>(restricted console)"]
        CUSTOMER["Customer / partner<br/>(external)"]
    end

    subgraph Internal["Witco Wavers Ltd controlled systems"]
        USERAPP["User application :2700<br/>desktop + tablet + PWA<br/>(confirmed)"]
        ADMINAPP["Admin application :6660<br/>desktop-first responsive<br/>(separate audience)"]
        MOBILE["Native mobile app<br/>(separate evaluation; not the PWA)"]
        API["Padi Mi backend<br/>(authorisation + domains)"]
        AI["AI orchestration + gateway"]
        DATA["Tenant-scoped data stores"]
        COMMS["Omnichannel gateway<br/>(WhatsApp, voice, SMS, email, web)"]
        AGG["Group aggregation layer<br/>(restricted role + audit)"]
    end

    subgraph External["External providers (proposed, unapproved)"]
        IDP["Identity provider"]
        MODELS["AI model providers"]
        TELCO["Telephony / WhatsApp / SMS"]
        OBS["Observability sink"]
    end

    BUSUSER --> USERAPP
    EXEC --> USERAPP
    EXEC --> MOBILE
    PLATADMIN --> ADMINAPP
    CUSTOMER --> COMMS

    USERAPP --> API
    ADMINAPP --> API
    MOBILE --> API
    API --> AI
    API --> DATA
    API --> AGG
    AGG --> DATA
    API --> COMMS
    AI --> MODELS
    API --> IDP
    COMMS --> TELCO
    API --> OBS
    AI --> OBS
```

### 3.2 Logical container view

```mermaid
graph TB
    subgraph Clients["Client tier"]
        WEB["User SPA :2700"]
        ADM["Admin SPA :6660"]
        MOB["Mobile app"]
    end

    subgraph Edge["Edge / transport"]
        CDN["CDN + WAF<br/>TLS, DDoS, rate limiting"]
        BFF["API gateway / BFF<br/>issuer + audience validation,<br/>routing, request ID"]
    end

    subgraph Core["Core backend (modular monolith first)"]
        AUTHZ["Identity + policy engine<br/>RBAC/ABAC, L1-L4"]
        TENANT["Tenant context resolver"]
        DOMAIN["Domain modules<br/>CRM, workflow, finance-read, reporting"]
        ORCH["AI orchestrator<br/>agents, tools, approvals"]
        GW["Model gateway<br/>routing, caching, budgets, fallbacks"]
        COMMC["Channel adapters<br/>WhatsApp, voice, SMS, email, web"]
        JOBS["Job runners + workflow workers"]
        AUDIT["Audit (append-only)"]
    end

    subgraph Data["Data tier"]
        PG["PostgreSQL<br/>tenant_id + RLS + JSONB"]
        VEC["pgvector / vector index"]
        REDIS["Redis<br/>cache, sessions, queues, rate limits"]
        OBJ["S3-compatible object store"]
        OLAP["Analytical store<br/>(phase-gated)"]
    end

    WEB --> CDN
    ADM --> CDN
    MOB --> CDN
    CDN --> BFF
    BFF --> AUTHZ
    BFF --> TENANT
    BFF --> DOMAIN
    BFF --> ORCH
    DOMAIN --> PG
    DOMAIN --> REDIS
    DOMAIN --> OBJ
    ORCH --> GW
    ORCH --> AUDIT
    ORCH --> JOBS
    COMMC --> REDIS
    COMMC --> OBJ
    JOBS --> PG
    AUDIT --> PG
    AUDIT --> OBJ
    TENANT --> PG
    PG --> VEC
    DOMAIN --> OLAP
```

**Diagram note (v0.3):** the container diagram shows **no separate event-bus component**. The initial proposal is to use PostgreSQL for durable state/audit and Redis Streams only if async fan-out is needed; a dedicated broker is not approved (§16.3). The earlier label "Audit + event bus" was removed to prevent the diagram implying an approved broker.

### 3.3 Component responsibilities

| Component | Responsibility | Explicitly does **not** do |
|---|---|---|
| User application (web + PWA) | Business-facing workspace: AI assistant, executive dashboard, CRM, communications, tasks, approvals, reports, voice; delivered as desktop web, tablet and installable mobile PWA (§5.4) | Administer platform; define permissions; bypass backend checks; cache sensitive data offline |
| Admin application | Register/manage business environments, users/groups, roles/permissions, agents, models/providers, integrations, workflows, audit, security, health, platform config; desktop-first responsive | Access tenant business data by default; grant itself administrator rights; approve its own privileged actions without audit |
| Native mobile app (separate evaluation) | Optional executive command centre with deeper native integration if justified (§15.1) | Replace the confirmed PWA requirement; hold long-lived credentials; execute L3/L4 actions without server-side approval |
| API gateway / BFF | Transport, request correlation, issuer/audience/signature/expiry validation, routing, rate limits | Make business authorization decisions alone; accept an Admin token on User endpoints |
| Tenant context resolver | Resolve `business_id` from authenticated identity + explicit selection; validate membership; set transaction-scoped RLS context | Trust a client-supplied `business_id`; use a pooled session variable that can leak between requests |
| Policy engine | Evaluate L1–L4 permissions, RBAC/ABAC, cross-business grants | Modify its own policy; grant cross-business access implicitly |
| Domain modules | CRM, workflow, finance-read, reporting, notifications | Own persistence logic duplicated from other modules |
| AI orchestrator | Agent lifecycle, tool registry, planning, approval gating, trace capture | Invoke tools without policy evaluation; self-grant permissions |
| Model gateway | Provider abstraction, routing, prompt caching, budgets, fallback, structured output | Contain business logic; hold tenant plaintext secrets |
| Channel adapters | Normalise inbound/outbound messages per channel | Store customer PII outside tenant boundary |
| Job runners | Async work, scheduled reports, retries, workflows | Bypass tenant context when dequeuing |
| Aggregation layer | Explicit, permissioned cross-business reads with audit | Provide a back door around per-business isolation |
| Audit/observability | Append-only decision and action record, metrics, traces | Store secrets or raw sensitive payloads |

---

## 4. Application separation

### 4.1 Two frontends, one backend **[CONFIRMED]**

The user application (`http://localhost:2700`) and admin application (`http://localhost:6660`) are **separate deployable frontends** with separate routes, bundles and session surfaces. They share:

- one design system package (tokens, primitives, layout, accessibility behaviour);
- one set of generated API client types;
- one authentication provider;
- one backend and one authorisation model.

They **must not** duplicate business logic or call each other's private endpoints. All authority is decided by the backend on every request.

### 4.2 Why separation matters for security

The admin console is a higher-privilege surface. Keeping it as a distinct application allows:

- separate identity audience / client registration and stricter session policy;
- network or identity-aware proxy restrictions in production;
- independent release cadence;
- a smaller attack surface on the user-facing app.

```mermaid
graph LR
    U["User SPA :2700<br/>audience: app-user"] -->|OAuth2/OIDC + PKCE| API["Backend API"]
    A["Admin SPA :6660<br/>audience: platform-admin"] -->|OIDC + MFA mandatory| API
    M["Mobile"] -->|OIDC + PKCE| API
    API --> PE["Policy enforcement<br/>per request"]
    PE --> DB["Tenant-scoped data"]
```

### 4.3 Shared design system **[CONFIRMED]**

Exact core palette:

| Token | Value | Usage |
|---|---|---|
| `color-black` | `#080B09` | Primary text, dark surfaces, high-contrast backgrounds |
| `color-white` | `#FFFFFF` | Base surfaces, light-mode text on dark |
| `color-neon` | `#B6FF00` | Primary actions, highlights, indicators, selected states |

Design direction **[CONFIRMED]**: premium enterprise software; futuristic but professional; clean, uncluttered; strong typography and hierarchy; refined navigation and dashboards; consistent across both apps; responsive desktop/tablet/mobile; **not a generic chatbot interface**.

**[PROPOSED]** Implementation approach: CSS custom properties as the single source of truth, exported from a design-token package; headless accessible primitives with custom styling; a component library of data tables, charts, forms, command palette, approval cards and status indicators. Neon green is reserved — it must not become a general background or large fill. Contrast of `#B6FF00` on `#080B09` is high; neon green on white must be avoided for text (use black text on neon surfaces).

### 4.4 Delivery modes: desktop, tablet and mobile/PWA **[CONFIRMED]**

The **same User application** is delivered in three modes. It is not one desktop layout squeezed into a narrow viewport, and the PWA is not a substitute for a native app.

```mermaid
graph TB
    USER["One User application codebase<br/>localhost:2700"]
    USER --> DESK["Desktop web<br/>multi-column dashboards,<br/>wide tables, command palette"]
    USER --> TAB["Tablet web<br/>adaptive columns,<br/>touch targets, split views"]
    USER --> PWA["Installable mobile PWA<br/>app-style bottom navigation,<br/>standalone display, icons"]
    DESK --> API["Shared backend API"]
    TAB --> API
    PWA --> API
    PWA --> SW["Service worker<br/>safe offline shell only"]
    SW --> SHELL["App shell + static assets<br/>(no sensitive business data)"]
    PWA --> PUSH["Push notifications<br/>where browser/OS supports"]
    PUSH --> CONS["Notification permission<br/>+ consent handling"]
```

Acceptance intent: responsive desktop, tablet and mobile layouts; mobile-first adaptation where appropriate; app-style mobile bottom navigation; touch-friendly controls; installable PWA with manifest, icons and `display: standalone`; safe offline application shell with strictly restricted offline functionality; online server-side authorisation for all sensitive operations. Detailed requirements are in §5.4.

### 4.5 Admin application protection **[CONFIRMED]**

- The Admin application at `localhost:6660` must be **responsive but desktop-first**.
- It has a **separate OIDC audience/client registration** from the User application and the native mobile client (§6.2, §8.4). Opening the console never automatically grants administrator privileges: privileges come from server-side grants checked on every request.
- Administrative sessions require MFA and step-up authentication for sensitive changes (§8.6).
- Making Admin an installable PWA is **not a requirement**; it is a **[DECISION PENDING]** future decision recorded in §30.

---

## 5. Frontend architecture

### 5.1 Structure **[PROPOSED]**

A pnpm workspace monorepo with:

```
apps/user-web        (localhost:2700; desktop web + tablet + installable PWA)
apps/admin-web       (localhost:6660; desktop-first responsive, separate audience)
apps/mobile          (native app, separate evaluation; NOT the PWA requirement)
packages/design-system
packages/pwa         (manifest, service worker, update strategy)
packages/api-client  (generated from OpenAPI)
packages/shared-types
packages/config
```

The User application is a composition of feature modules mirroring backend domains: assistant, dashboard, workspace selector, CRM, communications, tasks/workflows, notifications/approvals, reports, voice. The Admin app has its own modules: business registry, identity/groups, RBAC, agents, models/providers, integrations, workflows, audit, security, health, platform config. Layout components adapt by breakpoint; business logic is shared, not duplicated per device.

### 5.2 Key rules **[PROPOSED]**

- Server state lives in a query cache with deterministic invalidation; client state is limited to ephemeral UI state.
- No business rule is implemented only in the client. Approval UI is a presentation of a server-side approval record.
- All destructive or L3 actions go through a server-issued approval token and are confirmed server-side online.
- Route guards check authentication; they do **not** decide authorization — the backend remains authoritative.
- Accessibility target WCAG 2.2 AA; keyboard navigation, focus management, labelled controls, visible focus, sufficient target size; touch targets sized for mobile use.

### 5.3 Confirmed User application delivery requirement **[CONFIRMED]**

The User application at `localhost:2700` **must** work as:

1. A full desktop web application.
2. A responsive tablet application.
3. An installable, app-like Progressive Web Application on mobile phones.

The PWA is an essential delivery mode of the User web application. It is **not** an optional alternative to the native mobile application, and the native application does not replace it. The same app remains accessible through a normal browser and is installable on supported devices. No sensitive action is permitted merely because it is performed in an installed PWA.

### 5.4 Responsive and PWA requirements **[CONFIRMED requirement; PROPOSED implementation detail]**

**Layout and interaction**
- Responsive desktop, tablet and mobile layouts: desktop uses multi-column dashboards and wide tables; tablet adapts columns and uses split views; mobile uses single-column flows with **app-style bottom navigation**.
- Mobile-first adaptation where appropriate: content priority, condensed navigation, larger touch controls, gesture sparingly and always with an accessible alternative.
- Touch-friendly controls and interaction patterns: minimum practical target sizes, safe spacing, no hover-only affordances, clear pressed/focus states.
- The desktop application must not simply be squeezed into a narrow mobile screen; the mobile experience must feel like a properly designed application.

**Installability**
- Web app manifest with name, short name, theme/background colours aligned to the approved palette (§4.3), `start_url`, scope, orientation preference and `display: standalone`.
- App icons in the required sizes for installation and home-screen display; icons derived from the design system, not generic placeholders.
- HTTPS delivery (localhost exempted in development) and a registered service worker with a valid fetch handler are installation prerequisites.

**Service worker and updates**
- Service worker strategy: precache a **safe application shell** (static assets, fonts, design-system resources) and use network-first with cache fallback only for non-sensitive static content.
- Explicit application update strategy: versioned shell, background update check, user-visible "new version available" prompt, skip-waiting on confirmation, and graceful handling of stale clients.
- Cache versioning and purging on logout, tenant switch and permission change.

**Restricted offline behaviour**
- Safe offline application shell only. Offline functionality is deliberately limited to: viewing already-loaded static UI, drafting non-sensitive notes, and queued non-side-effecting reads that are revalidated online.
- **No** sensitive financial, administrative or permission-changing action while offline. No approvals, no role/permission changes, no refunds/payouts (illustrative only and out of scope in Phase 0), no customer-data writes committed offline.
- **No unauthorised caching of sensitive business information.** The exact offline storage classes, encryption, logout, expiry, clearing and conflict-resolution rules are specified in §5.7.
- All sensitive operations require online authentication and fresh online server-side authorisation; offline state never grants authority.

**Notifications**
- Push notification support **only where supported by the browser and operating system**; capability detection with graceful degradation to in-app notifications.
- Notification permission and consent handling: request permission in context with a clear explanation, record consent, respect withdrawal, avoid sensitive content in notification payloads (§15.2), and provide per-business notification preferences.

**Accessibility, testing, security**
- Accessibility: WCAG 2.2 AA, keyboard and screen-reader support, visible focus, adequate contrast (especially neon-green usage rules), reduced-motion support and text resizing.
- Responsive viewport and device testing: defined breakpoint matrix, browser/device lab or emulated matrix covering desktop, tablet and phone sizes, installation test, offline-shell test, update test, touch-target and accessibility audit in CI.
- Route guards are authentication checks only; authorization remains server-side. Tokens are not stored in service-worker-accessible caches.

### 5.5 Native application distinction **[PROPOSED]**

React Native + Expo remains a **separately evaluated** native mobile option (§15.1). It must not replace the PWA requirement. A native app provides meaningful additional capability only where the PWA cannot: reliable background execution, OS-level push on restricted platforms, secure hardware storage (Keychain/Keystore) and biometric step-up, deeper telephony/SMS/contact integration, offline native storage under company policy, and app-store distribution. Do **not** assume both must be built simultaneously; a decision on native timing is recorded in §30 as **[DECISION PENDING]**.

### 5.6 Recommendation — React + TypeScript + Vite (both SPAs) **[PROPOSED]**

- **What it does:** TypeScript SPA with fast dev server (configurable to ports 2700/6660), component-based UI, strong typing, PWA support via manifest and service worker.
- **Why:** Shared language and generated types across frontend and backend; fast iteration; fits dashboard-heavy enterprise UI with responsive/PWA delivery; low hosting cost (static assets behind CDN).
- **Alternatives considered:** Next.js/React Server Components; Angular; Vue 3 + Nuxt.
- **Advantages:** flexible, excellent tooling, easy shared design system, no server runtime required for the frontends, strong accessibility libraries, straightforward PWA implementation.
- **Disadvantages:** SPA SEO/session handling is irrelevant here but initial load must be managed; client-side routing needs careful auth handling; no built-in SSR (not required for authenticated apps); service worker adds update/cache complexity.
- **Cost/ops:** static hosting on CDN/object storage — very low cost; two independent deployments.
- **Status:** **[PROPOSED]**. Next.js remains the strongest practical alternative (§24.2.1); no frontend framework is confirmed.

### 5.7 Offline storage specification **[CONFIRMED restrictions; PROPOSED mechanics]**

The PWA must not treat the browser as a business data store. The following table defines exactly what may and may not be kept offline.

| Data class | Offline storage permitted? | Controls |
|---|---|---|
| Application shell and static assets (HTML/CSS/JS bundles, fonts, design-system resources, icons) | **Yes** | Service-worker precache only; versioned; integrity-hashed; never tenant-specific; purge on version update |
| Non-sensitive preferences (theme, language, layout, notification preferences, last non-sensitive view) | **Yes** | Plain local storage acceptable if non-sensitive; no `business_id`-scoped business content; cleared on device logout |
| Unsynchronised user drafts of **non-sensitive** notes | **Conditionally yes** | Encrypted at rest with a key not persisted in the same store; scoped to user + business; short TTL; synced and deleted on next online success; conflict resolution = explicit user choice between local draft and server version; never auto-committed |
| Business records (CRM contacts, cases, messages, tasks, reports, audit events) | **No** | No service-worker cache, localStorage or IndexedDB copy. Rendered data stays in memory only and is evicted on navigation/logout/tenant switch |
| Financial information of any kind (balances, transactions, invoice/payout references, refunds) | **No** | No offline copy, no draft, no cache, no screenshot-style persistence |
| Authentication tokens, refresh tokens, approval tokens, privileged state | **No** | Tokens never in service-worker-accessible caches or persistent browser storage; in-memory only for the session; online re-authentication required after offline period |
| Privileged actions (approvals, role/permission changes, administrative changes, any L3/L4 action) | **No execution offline** | Queued intent is not permitted; action must be re-entered online with fresh server-side authorisation |

Additional rules **[PROPOSED]**:

- **Device logout** clears all permitted offline stores (preferences and drafts), revokes the session server-side (§8.8) and unregisters cached shell versions that contain stale code.
- **Expiry:** drafts expire after a defined short window **[DECISION PENDING]**; expired drafts are deleted, not silently synchronised.
- **Cache clearing:** on tenant switch, permission change, membership removal or token revocation, all offline stores are purged before the new context is loaded (§7.5, §8.8).
- **Conflict resolution:** server is authoritative. A draft that conflicts with a changed server record is presented to the user for explicit resolution; no automatic merge, no overwrite of server data.
- **No sensitive action may execute offline** under any circumstance; a denied offline attempt produces a clear message and no local side effect.
- Verification tests are specified in §34.9.

---

## 6. Backend and API architecture

### 6.1 Style **[PROPOSED]**

Start with a **modular monolith** — one deployable backend with strictly module boundaries (identity, tenancy, CRM, workflow, AI orchestration, communications, finance-read, reporting, audit). Split into services only when a module has proven independent scaling, deployment or isolation needs (e.g., the AI orchestrator or channel workers). This avoids distributed-system overhead during Phase 0–4 while preserving clean seams.

### 6.2 API contract **[PROPOSED]**

- REST/JSON for resource operations; WebSocket (or SSE) for streaming assistant output, notifications and voice events.
- OpenAPI as the machine-checkable contract; server and client types generated from it.
- Versioned paths (`/v1/...`), consistent error envelope, cursor pagination, filtering, idempotency keys for side-effecting POSTs.
- Every request has a correlation ID propagated through logs, traces and audit records.
- **[PROPOSED]** API version deprecation and sunset policy (F-L4): a version is supported for a defined minimum period after a successor is released; deprecation is announced in API responses (`Deprecation`, `Sunset` headers) and developer documentation; no endpoint is removed without a migration guide and a recorded owner decision. **[DECISION PENDING]** the exact support window.

### 6.3 Layering **[PROPOSED]**

```
Transport (controllers/gateways)
  -> AuthN + tenant resolution middleware
  -> Policy enforcement (L1-L4, RBAC/ABAC)
  -> Application/use-case services (orchestration)
  -> Domain modules (business rules)
  -> Repository/port interfaces
  -> Persistence adapters (Postgres, Redis, object store)
```

Domain modules never import transport concerns; repositories are the only components issuing tenant-scoped queries.

### 6.4 Recommendation — NestJS + TypeScript (with Fastify adapter) **[PROPOSED]**

- **What it does:** opinionated Node.js framework with modules, dependency injection, guards/interceptors/pipes — a natural fit for tenant guards, RBAC guards, audit interceptors and validation.
- **Why:** structure matches the required layering; DI enables testable policy and repository substitution; TypeScript shares types with frontends; Fastify adapter improves throughput.
- **Alternatives considered:** Fastify/Express bare; FastAPI (Python); Go (Gin/Fiber); Django REST; Spring Boot.
- **Advantages:** strong conventions, guard-based authz, great testing story, single language across stack.
- **Disadvantages:** Node single-threaded CPU limits for heavy compute (not expected here — AI compute is external); decorator-based metadata can be opaque to newcomers.
- **Cost/ops:** modest container resources; horizontal scaling behind a load balancer; mature ecosystem.
- **Status:** Proposed. FastAPI is the strongest alternative if the team prioritises Python-based ML tooling; it would split the type-sharing benefit.

### 6.5 Backend-for-frontend consideration **[PROPOSED]**

A thin BFF per client (user, admin, mobile) may aggregate calls, but must remain **authorization-transparent**: it forwards identity and never broadens scope. Start without a BFF; add one only if client aggregation complexity justifies it. A BFF must never accept a token on behalf of a different audience (§6.6).

### 6.6 Token validation at the edge **[PROPOSED — required by F-H4]**

Every API request is validated at the gateway before routing:

- **Signature** verified against the trusted issuer's published keys; key rotation supported.
- **Issuer (`iss`)** must equal the configured trusted issuer; unknown issuers are rejected.
- **Audience (`aud`)** must match the client for which the token was issued. Three separated audiences: `app-user` (User web + PWA), `platform-admin` (Admin console), `native-mobile` (native app, if built).
- **Expiry (`exp`) and not-before (`nbf`)** enforced with small clock skew; revoked/expired sessions rejected via the revocation list (§8.1).
- **Client binding**: where applicable, validate the granted client against the presenting client; an Admin token must not be accepted by User endpoints, and vice versa. Tenant/business scope is **not** taken from the token — it is resolved server-side (§7.2).
- Failures produce a 401 and an audit event; repeated failures trigger security alerting (§19.5).

---

## 7. Multi-business identity and tenancy

### 7.1 Business environment as a first-class entity **[CONFIRMED]**

A `business_environment` is a group-level registry record. Ona is one environment among many. The schema must not contain Ona-specific tables or fields as first-class concepts; Ona-specific data lives in tenant-scoped domain records and adapters.

### 7.2 Isolation model and safe RLS handling **[PROPOSED — required by F-C1]**

Defence in depth, four layers:

1. **Application layer:** the tenant context resolver derives `business_id` from validated server-side membership and an explicit business selection. A client-supplied `business_id` is a *request*, never an authority; it is checked against membership before use (§7.5). Missing, ambiguous or invalid context **fails closed** with a 403 and an audit event.
2. **Policy layer:** a central policy engine evaluates L1–L4, RBAC/ABAC and any cross-business grant before any data access or side effect (§8.3).
3. **Data layer:** every tenant-owned table has `business_id` and PostgreSQL RLS policies that compare it to a tenant setting. Application queries also include `business_id` for clarity and portability, so isolation survives a database migration.
4. **Process layer:** background jobs carry `business_id` (and actor identity) in the payload and re-establish tenant context on dequeue (§16.2). Jobs never inherit a pooled connection's previous context.

**Mandatory RLS connection rule — no unsafe session variable.** Tenant context is set with a **transaction-scoped `SET LOCAL`** inside the same transaction as the tenant query:

```
BEGIN;
SELECT set_config('app.business_id', :validated_business_id, true); -- true = local to transaction
... tenant-scoped statements ...
COMMIT; -- or ROLLBACK on any error
```

- The third argument `true` makes the setting local to the transaction. It cannot leak to a subsequent request that reuses the same pooled connection. A plain session-level `SET` is **prohibited** for tenant context.
- RLS policies read the setting with `current_setting('app.business_id', true)`; if it is missing or empty, the policy evaluates to **no rows** (fail closed).
- The repository/unit-of-work wrapper is the only component allowed to open a tenant transaction and set the context; application code cannot set it ad hoc.
- The DB role used by the application has **no** `BYPASSRLS` attribute (§7.4).
- With transaction-mode pooling (e.g., PgBouncer in transaction mode), a connection is returned to the pool only after `COMMIT`/`ROLLBACK`, so the local setting is discarded with the transaction. Session-mode pooling is also safe but not required. The rule is the transaction scope, not the pooler.
- Background jobs call the same wrapper with the `business_id` from their payload; there is no reliance on ambient session state.

```mermaid
graph LR
    REQ["Request<br/>identity + requested business"] --> RES["Tenant context resolver<br/>validate membership"]
    RES -->|valid| CTX["Immutable TenantContext<br/>business_id, roles, grants"]
    RES -->|invalid| DENY["403 / fail closed"]
    CTX --> PEP["Policy enforcement point"]
    PEP --> PIP["Policy information point<br/>roles, L1-L4, grants"]
    PIP --> DEC{"Allowed?"}
    DEC -->|yes| REPO["Tenant-scoped unit of work<br/>BEGIN + SET LOCAL + query + COMMIT"]
    DEC -->|no| DENY2["Deny + audit"]
    REPO --> POOL["Pooled connection<br/>context discarded at COMMIT"]
    POOL --> DB[("PostgreSQL RLS")]
```

The `SET LOCAL` rule above is a **database security requirement**, not a verified behaviour. The complete set of database requirements, owner/bypass considerations, `USING`/`WITH CHECK` policy rules, propagation to replicas/vector/audit/workers, and the distinction from pending implementation choices are specified in §7.7. Automated cross-tenant test specifications are in §34.1–§34.2.

### 7.3 Tenancy storage strategies compared **[PROPOSED]**

| Strategy | Isolation strength | Cost | Ops complexity | Fit |
|---|---|---|---|---|
| Shared schema + `business_id` + RLS | High (logical), depends on correct RLS | Low | Low | Recommended default |
| Schema per business | Higher | Medium | Medium | For businesses needing separate schema-level controls |
| Database per business | Highest | High | High | Regulated / high-value tenants only; complicates group reporting |
| Separate deployment per business | Highest | Very high | Very high | Not recommended at this stage |

**Recommendation:** shared schema with RLS as the default, with a documented migration path to schema- or database-per-business for specific environments (e.g., a financial business) without changing domain code. **[DECISION PENDING]** whether any known business (Wavers Capital) requires physical isolation from inception.

### 7.4 Safe group aggregation mechanism **[CONFIRMED + PROPOSED — required by F-C2]**

Consolidated intelligence is a **separate capability**, not a relaxation of isolation. It never uses a generic `BYPASSRLS` role and never exposes raw cross-business tables.

**Mechanism**
- A dedicated, restricted database role (`aggregation_role`) owns **no** tenant tables and has no `BYPASSRLS`. It can execute only a small set of predefined `SECURITY DEFINER` aggregate functions (or equivalently protected `security_barrier` views) whose bodies are owned by a privileged definer and whose logic enforces tenant boundaries.
- Every function accepts explicit, validated inputs: requesting principal, purpose, permitted `business_id` list, time window and filters. It checks that the caller holds `group:aggregate` and that each requested business is within the grant's scope; invalid scope fails closed.
- Functions return only aggregates (counts, sums, labelled metrics) with `source_business` and `freshness` columns. No arbitrary SQL, no row-level exports, no free-form query interface.
- Database-level auditing records function call, caller, arguments, scope and timestamp in an append-only table; application-level audit (§19.1) records principal, purpose, businesses, filters and result summary (§23.3).
- The aggregation service identity is separate from the tenant application role and from human admin accounts; it cannot be used interactively and its credentials live in the secret manager (§20.2).
- Group intelligence therefore comes from **predefined, purpose-limited, audited aggregate functions**, not from bypassing RLS on tenant tables.

```mermaid
graph TB
    E["Group executive<br/>group:aggregate grant"] --> API["Backend API<br/>validate grant + purpose + scope"]
    API --> SVC["Aggregation service<br/>no direct tenant table access"]
    SVC --> FN["SECURITY DEFINER aggregate functions<br/>input + scope validation"]
    FN --> AUDITDB[("DB-level audit<br/>call, args, scope")]
    FN --> VIEWS[("Tenant tables under RLS<br/>definer reads only via approved logic")]
    FN --> OUT["Aggregates only<br/>source_business + freshness"]
    OUT --> AUDITAPP["Application audit log"]
    OUT --> E
    X["No generic BYPASSRLS role<br/>No raw row export"] -.->|prohibited| SVC
```

### 7.5 Business selection and switching **[PROPOSED — required by F-M2]**

- The selected business is conveyed in a server-verifiable way (proposed: authenticated session claim plus an explicit `X-Business-Id` request header; **[DECISION PENDING]** final transport, with subdomain/path as alternatives).
- On every request the resolver checks that the authenticated user has an active membership for that business (§8.5). A business ID not present in memberships is rejected; no temporary or implicit elevation is possible.
- Switching businesses requires a conscious user action, is audited as a tenant-switch event, and drops any cached client state belonging to the previous business (including PWA caches, §5.4).
- Group aggregate requests do not use business selection as authority; they use the explicit `group:aggregate` path in §7.4.

```mermaid
graph TB
    C["Client sends identity + requested business"] --> V{"Membership valid<br/>server-side?"}
    V -->|no| D["403 + audit; no data"]
    V -->|yes| T["Begin transaction"]
    T --> L["SET LOCAL app.business_id = validated id"]
    L --> Q["Tenant query under RLS"]
    Q --> CM["COMMIT / ROLLBACK"]
    CM --> P["Pooled connection reused<br/>local context gone"]
    J["Background job payload<br/>business_id + actor"] --> T
```

### 7.6 Business decommissioning **[PROPOSED — required by F-M4]**

Adding a business is only half the lifecycle. A decommission procedure must define, before any business is offboarded: data export in a documented format, retention and legal-hold interaction, deletion of tenant records and derived aggregates, revocation of memberships and channel identities, purging of tenant data from backups according to a defined schedule, and an audited decommission record. **[IMPLEMENTATION GATE]** no business may be offboarded until this procedure and its backup-purge behaviour are approved and tested.

### 7.7 Database security requirements (v0.3 hardening) **[REQUIREMENTS; IMPLEMENTATION PENDING]**

These are **requirements** for the PostgreSQL design. They are not claims that the rules are configured or tested.

| Requirement | Rule | Why it matters |
|---|---|---|
| FORCE ROW LEVEL SECURITY | Every tenant-owned table must have `FORCE ROW LEVEL SECURITY` enabled in addition to `ENABLE ROW LEVEL SECURITY`. | PostgreSQL table owners bypass RLS unless FORCE is set. Without it, an application role that owns the tables can read every tenant (v0.2 assessment gap). |
| Table ownership | Tenant tables are owned by a dedicated schema-owner role that is **not** the application runtime role and has no interactive login. Application and reporting roles are granted access only through RLS. | Removes owner bypass as a practical path. |
| Privileged roles | No application, reporting, background-worker or aggregation runtime role may hold `BYPASSRLS`, `SUPERUSER` or membership of a role that does. Privileged maintenance uses break-glass with logging (§8.6) and is never used for tenant queries. | Prevents an ambient bypass. |
| `USING` policies | Every tenant table has a `USING (business_id = current_setting('app.business_id', true)::uuid)`-equivalent policy for SELECT and existing-row visibility. | Reads are scoped. |
| `WITH CHECK` policies | INSERT/UPDATE/DELETE-capable policies include `WITH CHECK (business_id = current_setting('app.business_id', true)::uuid)`. `ALL` policies specify both clauses explicitly rather than relying on defaults. | Prevents writing rows into another business. v0.2 specified visibility only. |
| Fail closed on missing context | `current_setting(..., true)` returns NULL when unset; policy comparison yields no rows and no writes. Empty, malformed or non-UUID context is rejected before the query. | No accidental group-wide visibility. |
| Transaction-scoped context under pooling | `SET LOCAL` (third argument `true`) inside the repository unit-of-work; connection returned to pool only after `COMMIT`/`ROLLBACK`. Session-level `SET` for tenant context is prohibited. | Prevents context leaking to the next request on a pooled connection. |
| Replicas | Read replicas and any reporting connection apply identical RLS and `SET LOCAL` rules; a replica must not be used as an unscoped data path. | Reporting must not become a bypass (§18.1, §22.2). |
| Vector search | pgvector tables are tenant-owned, carry `business_id`, have FORCE RLS with `USING`/`WITH CHECK`, and are queried only through the tenant unit-of-work. | Retrieval cannot cross businesses (§10.10). |
| Audit records | Audit tables carry `business_id` where tenant-scoped; group-level audit rows have a separate model. Audit writes set the same validated context. The append-only store is not writable by application or aggregation roles. | Audit cannot be corrupted or used as a side channel. |
| Background workers | Workers re-establish `SET LOCAL` from the **validated** job payload (§16.4) in a fresh transaction; they never inherit pool state or the enqueuer's session. | Async work is tenant-scoped. |
| `SECURITY DEFINER` functions | Pinned `SET search_path = <controlled schema>, pg_temp`; owned by a dedicated definer role; binary executable only to `aggregation_role`; no dynamic SQL from caller input; all inputs validated and bound as parameters; function body contains explicit scope checks. | Prevents `search_path` hijacking and privilege abuse (v0.2 assessment gap). |
| Aggregate leakage | Minimum group size and suppression rules (§7.9) applied inside the definer function before returning results. | Prevents individual records being inferred from small aggregates. |
| Test coverage | Automated cross-tenant tests in §34.1–§34.2 are a Phase 1 exit requirement. | A requirement is not evidence; tests must be executed. |

**Implementation choices that remain pending and are NOT decided by the table above:** the specific migration tool, pooler product and mode, concrete role names, UUID versus text key type, index strategy, encryption key service, and whether any business receives physical database isolation (§7.3, D-039). These require owner decisions (§35) and do not become approved because they appear here.

### 7.8 Automated cross-tenant access test requirement **[IMPLEMENTATION GATE]**

Phase 1 cannot complete until the cross-business, RLS, pooled-connection, aggregation, job and PII matrices in §34.1–§34.5 and §34.10 are executed and retained as evidence. The tests are specified in this document; no test has been run.

### 7.9 Group aggregation safety requirements **[REQUIREMENTS; MECHANISM PENDING]**

In addition to §7.4:

- **Minimum group size:** no aggregate is returned where the contributing record count is below an approved minimum (proposed floor to be decided, **DECISION PENDING**). Suppression is applied inside the `SECURITY DEFINER` function.
- **Complementary suppression:** where two aggregates could be subtracted to reveal a suppressed group, both are suppressed.
- **Purpose binding:** `purpose` is a controlled, enumerated value checked against the grant; free-text purpose is not accepted as authorisation.
- **Scope ceiling:** the grant defines the maximum set of businesses and time window; requests exceeding it are denied, not clipped silently.
- **Definer restrictions:** pinned `search_path`, no dynamic SQL, parameterised inputs, execute privilege limited to `aggregation_role`, and an audit row written by the function itself (§7.7).
- **Audit protection:** the DB-level audit table is append-only and not writable by `aggregation_role` or the definer.

These are requirements. The concrete aggregate function set, minimum size and purpose taxonomy await owner approval (§35).

---

## 8. Authentication and authorization

### 8.1 Identity model **[PROPOSED — required by F-H1 and F-H4]**

- OIDC/OAuth2 with PKCE for SPAs, PWA and mobile; MFA for admin and all privileged roles; step-up authentication for sensitive operations (§8.6).
- **Short-lived access tokens** (proposed range: minutes, not hours — **[DECISION PENDING]** exact lifetime) and refresh-token rotation with replay detection.
- Tokens carry identity and role/group identifiers for convenience only. **Role identifiers in a token are never treated as current authority for privileged actions**: the policy information point fetches current grants from the authorisation authority on every privileged request (§8.3, §8.5). This prevents a revoked administrator from retaining power until token expiry.
- Revocation handling: a central revocation record plus a Redis-backed denylist keyed by subject/session/jTI. **"Immediate" is defined operationally in §8.8, not promised as instantaneous.** The maximum acceptable propagation time and fail-closed behaviour are decided there; the previously used "expected to be immediate" wording is withdrawn. **[IMPLEMENTATION GATE]** the agreed propagation behaviour must be demonstrated before Phase 1 completion.
- Separate client registrations/audiences for `app-user`, `platform-admin` and `native-mobile`; validation rules in §6.6. Opening the Admin console never grants admin privileges.
- Service-to-service calls use short-lived JWTs or mTLS; no shared static service passwords.
- **Business scope is not trusted from the token alone** — the backend resolves membership and current selection (§7.2, §7.5).

### 8.2 Four permission levels **[CONFIRMED]**

| Level | Definition | Examples | Enforcement |
|---|---|---|---|
| L1 | Read, respond, report | Answer questions, generate reports from authoritative data | Server-side read scope; tenant-scoped repository; no side effects |
| L2 | Execute approved routine tasks | Create CRM records, send standard notifications, schedule reports | Server-side action permit; pre-approved operation catalogue |
| L3 | Human approval required | Refunds, payouts, suspensions, disputed payment releases | Approval workflow; dual control; approval token; audited |
| L4 | Restricted/prohibited | Credential exposure, ownership transfers, critical deletion, self-modification of permissions | Denied by policy; no UI path; alert on attempt |

Rules **[CONFIRMED]**: all permissions enforced server-side; agents may not grant themselves permissions or cross business boundaries without explicit authorisation; every cross-boundary action is traceable.

### 8.3 Policy model **[PROPOSED]**

Hybrid RBAC + ABAC:

```
permit = role_allows(action, resource)
         AND tenant_context.matches(resource.business_id)
         AND level_allows(action, L1..L4)
         AND (action is cross-business ? explicit_grant_exists : true)
         AND conditions(time, purpose, approval) satisfied
```

A central policy engine is invoked by application services before side effects. Denials produce audit events; repeated L4 attempts trigger security alerts.

### 8.4 Recommendation — Keycloak (self-hosted) as IdP **[PROPOSED]**

- **What it does:** OIDC identity provider with users, groups, roles, MFA, SSO, admin console.
- **Why:** open source, avoids per-user licensing, supports the group/business group hierarchy, can be self-hosted for control and data residency.
- **Alternatives considered:** Auth0/Clerk/Cognito (hosted); Authentik; custom identity service.
- **Advantages:** control, no user-seat cost, rich role/group model, standards-based.
- **Disadvantages:** self-hosting operations (HA, upgrades, backups); must avoid admin-console customisation becoming business logic; performance tuning needed.
- **Cost/ops:** infrastructure cost only; requires careful secret and backup handling.
- **Status:** **[PROPOSED]**; **[DECISION PENDING]** hosted IdP vs self-hosted depends on budget vs control preference (§30).

### 8.5 Authority model — single source of truth **[PROPOSED — required by F-H2]**

Avoiding competing sources of truth is a design requirement. Proposed division of authority:

| Concern | Authoritative system | Notes |
|---|---|---|
| Authentication (proof of identity, credentials, MFA, session) | IdP (Keycloak or hosted alternative) | Issues OIDC tokens; owns password/MFA policy |
| User identity records (profile, lifecycle) | IdP | Application stores a stable immutable `subject_id` reference, not a second editable profile |
| Business memberships (which user belongs to which business) | Application `business_environment` + `membership` tables | IdP may carry group hints for token claims but is not authoritative for access decisions |
| Role and permission grants (L1–L4, `group:aggregate`) | Application policy/grant store | IdP roles may be mirrored as *input claims*, but the application grant store decides; no write path from token claims into grants |
| Business registry and configuration | Application `business_environment` / `business_config` | Group-level; not an IdP concern |
| Consent records | Application consent domain (§12.3) | Per business and channel |

Synchronisation: one-way from IdP to application for identity/subject and group hints on login and via webhook; the application never writes identity authority back. Grant changes are made only through the application's approved administrative workflow (§8.6), are versioned, and are reflected in the policy information point within the bounded propagation time defined in §8.8. Duplicate editable stores of roles/users are prohibited.

### 8.6 Administrative separation of duties **[PROPOSED — required by F-H3]**

- **Two-person approval** for sensitive role and permission changes, new `group:aggregate` grants, model/provider changes and integration credential changes. The approver must be a different principal from the requester; both are recorded in the audit log.
- **Privileged-session logging**: all Admin console sessions are recorded with actor, time, IP/device, actions and reason; session recordings or equivalent structured traces are retained under the audit retention policy (§19.5).
- **MFA and step-up authentication** required before any privilege change, with re-authentication for high-risk operations.
- **Break-glass access**: a time-limited emergency role with automatic expiry (proposed: hours, not days), mandatory reason, two-person authorisation, full session logging and post-use review. It cannot modify its own permissions and cannot be used to bypass L4 restrictions.
- **Security alerts** on privilege grants, break-glass use, repeated denials and L4 attempts (§19.5).
- **Independent audit of administrator actions**: audit records are written to an append-only store that Admin operators cannot edit or delete (§19.1), and review is performed by a party outside the requesting admin's authority.
- Admin actions never grant the actor access to tenant business data by default; tenant data access requires a separate, explicit, audited grant.

```mermaid
graph TB
    A["Admin principal<br/>MFA required"] --> REQ["Sensitive change request<br/>role / grant / integration"]
    REQ --> APP["Second approver<br/>different principal"]
    APP --> POL["Application grant store<br/>authoritative"]
    POL --> VER["Policy information point<br/>bounded update (§8.8)"]
    POL --> AU["Append-only audit<br/>request + approval + actor"]
    BR["Break-glass request<br/>reason + expiry"] --> APP2["Two-person authorisation"]
    APP2 --> TMP["Time-limited role<br/>auto-expiry, logged"]
    TMP --> AU
    X["Self-grant / self-approval<br/>L4 self-modification"] -.->|denied| POL
```

### 8.7 Permission enforcement path **[CONFIRMED + PROPOSED]**

Every action, whether from UI, API, agent, job or voice, follows the same server-side path: token validation (§6.6) → tenant resolution (§7.2) → current-grant policy evaluation (§8.3, §8.5) → level check (L1–L4, §8.2) → execution → audit (§19.1). L3 actions pause at an approval gate (§23.2); L4 actions are denied and alerted. No client, including the PWA, is trusted to decide authority.

### 8.8 Permission revocation mechanics **[REQUIREMENTS; VALUES PENDING]**

The v0.2 phrase "immediate revocation" is replaced by a defined operational contract. No instantaneous guarantee is claimed.

| Question | Defined behaviour |
|---|---|
| What "revocation" means | The authoritative grant store marks the grant/session/membership inactive with a version increment. Subsequent **authorization decisions** consult current state, so a revoked principal cannot obtain a new favourable decision. Already-issued tokens are not magically recalled. |
| Maximum propagation time | **[DECISION PENDING]** — proposed ceiling: a bounded number of seconds from grant deactivation to every API/worker instance refusing privileged actions. The value must be approved and measured (§35). |
| Primary enforcement | Short-lived access tokens (proposed lifetime: minutes; exact value pending §35), refresh-token rotation with replay detection, and current-grant fetch on every privileged action (§8.1, §8.5). |
| Denylist role | Central revocation record plus Redis denylist keyed by subject/session/jTI, checked at the gateway (§6.6) and before privileged actions. It accelerates revocation; it is not the sole authority. |
| Revocation service unavailable | **Fail closed for privileged actions**: if the denylist/revocation service cannot be consulted, L2/L3 actions and all administrative/aggregation actions are denied with a 503 and an alert. L1 reads may be served only from already-validated context under a documented degraded-mode policy; no new authority is granted. |
| Privileged actions | Always re-check current grants immediately before execution; a stale token never suffices (§8.7, §10.10, §16.4). |
| Token lifetime and refresh | Access token lifetime short and bounded; refresh tokens rotate on use with replay detection; a revoked family is rejected across instances. Exact lifetimes are **[DECISION PENDING]**. |
| Session invalidation | Logout, privilege change, suspected compromise, membership removal and admin offboarding deactivate the session, increment the grant version, add the jTI/subject to the denylist, dispatch an invalidation event (§16.3) and clear PWA offline stores (§5.7). |
| Queued and asynchronous work | Workers revalidate current grants and membership at execution time (§16.4); a job enqueued before revocation is dead-lettered, not executed. AI memory and caches are purged (§10.10, §10.7). |
| Recovery | After service restoration, denied requests are retried by the client; no automatic replay of side-effecting actions without a fresh idempotency key and fresh authorisation. |

Evidence: §34.7. This is a design contract; no propagation measurement exists yet.

### 8.9 Identity-provider webhook verification **[REQUIREMENTS; IMPLEMENTATION PENDING]**

IdP webhooks carry identity/group hints only. The application grant store remains the sole authorization authority (§8.5). Requirements:

- **Signature verification:** verify each webhook signature using the IdP's published signing key and the documented algorithm; reject invalid signatures with 401 and an audit event.
- **Replay protection:** each event has a unique ID; consumed IDs are recorded idempotently; redelivery is a no-op, not a second sync.
- **Timestamp validation:** reject events outside an approved clock-skew window; record the event timestamp.
- **Event authenticity:** validate issuer, event type, tenant/group mapping and payload schema; unknown event types are ignored and audited.
- **Failure handling:** invalid, stale or unverifiable events are rejected, dead-lettered and alerted; they must not modify user identity, group hints or sessions. Sync failures are retried with backoff, never applied partially.
- **Scope of effect:** a verified webhook may update the mirrored subject/group hint records. It **cannot** create or widen application permission grants, which remain under the administrative workflow (§8.6).
- **Separation preserved:** authentication stays in the IdP; authorization stays in the application (§8.5). A successful IdP event never becomes an application grant.

Test specification: §34.7.

---

## 9. Database and data ownership

### 9.1 Recommendation — PostgreSQL **[PROPOSED]**

- **What it does:** relational database with transactions, JSONB, Row-Level Security, full-text search, and extensions (pgvector).
- **Why:** ACID for CRM/financial-adjacent records; RLS gives a strong isolation primitive; JSONB allows module evolution without constant migrations; pgvector covers initial AI retrieval needs; mature backup/PITR tooling.
- **Alternatives considered:** MySQL/MariaDB; MongoDB; CockroachDB; SQL Server.
- **Advantages:** correctness, flexibility, one engine for relational + document + vector needs, excellent cost/performance.
- **Disadvantages:** RLS must be tested rigorously; very large analytical scans need a separate analytical store; vertical scaling ceiling for a single primary.
- **Cost/ops:** managed PostgreSQL or self-hosted on controlled VMs; read replicas for reporting; PITR backups.
- **Status:** Proposed.

### 9.2 Ownership rules **[CONFIRMED + PROPOSED]**

- Every business-owned record is stamped with `business_id`, creator, timestamps and source system.
- Source-of-truth per field must be documented before any Ona integration (charter §8) — Phase 0 records this as unresolved, not assumed.
- Financial records are tenant-owned and read-only through the AI layer unless an explicit, approved operation exists.
- Aggregates are derived, never authoritative.

### 9.3 Domain data groups **[PROPOSED]**

| Domain | Core records (illustrative) | Notes |
|---|---|---|
| Identity | subject reference, user profile link, group hint, role/grant, approval | IdP authoritative for authentication; application grant store authoritative for authorization (§8.5) |
| Tenancy | business_environment, membership, business_config | Group-level registry |
| CRM | contact, organisation, deal, case, activity, tag | Tenant-scoped; source IDs optional |
| Communications | conversation, message, channel_identity, consent | Encrypted at rest; retention policy |
| Workflow | definition, instance, task, approval, job | Per-business definitions |
| Finance-read | transaction_summary, invoice_ref, payout_ref | Read model; no transaction execution in Phase 0 |
| AI | agent_config, prompt_version, tool_permit, trace, feedback | No plaintext secrets |
| Reporting | report_definition, report_run, metric | Derived; cached aggregates |
| Audit | audit_event, approval_event, access_event | Append-only, tamper-evident |

### 9.4 Caching and search **[PROPOSED]**

- **Redis** for session/revocation lists, rate limits, idempotency keys, job queues and short-lived caches.
- **pgvector** for initial semantic search over tenant-scoped documents.
- Dedicated search (OpenSearch/Meilisearch/Typesense) and analytical store (ClickHouse) are **phase-gated** — add only when measurable triggers are met (§18.3), not on assumption.

### 9.5 Sensitive PII, encryption and searchable CRM **[PROPOSED — required by F-H5]**

Encryption at rest alone does **not** solve searchable-data requirements. The proposed approach:

- **Classification first**: tag fields as public, internal, personal, sensitive personal and financial-derived (§9.2). Only fields classified sensitive personal receive field-level encryption; whole-disk/database encryption covers everything else.
- **Field-level encryption** for sensitive PII (e.g., identification numbers, contact details where required) using envelope encryption with a KMS-managed data-encryption key; key per environment/tenant where policy requires.
- **Secure search** via blind indexes: store a keyed, deterministic one-way token (HMAC with a secret key) for exact-match lookups; use partial/tokenised blind indexes for prefix search where needed. Do not rely on plain equality over ciphertext, and do not assume full-text or fuzzy search works on encrypted fields.
- **Trade-off**: blind indexes reveal equality/prefix patterns and are unsuitable for arbitrary full-text search. Where full-text search over sensitive PII is genuinely required, a **[DECISION PENDING]** is needed to choose between a protected search index with strict tenant scoping and restricting search to non-sensitive fields. This is not silently assumed to be solved.
- **Key management**: keys held in the secret manager/KMS (§20.2), never in code or repo; per-key access policy, rotation schedule, versioned keys so old data remains decryptable, and re-encryption procedure. **[DECISION PENDING]** rotation interval.
- **Access logging**: every decryption of sensitive PII is logged with actor, tenant, purpose and correlation ID (§19.1); unusual access is alerted.
- **PII redaction before external providers**: customer PII is redacted or tokenised before being sent to external AI model, STT or TTS providers (§10.2, §14.4, §20.4). Local processing is used where residency rules require it (§26.5).

---

## 10. AI architecture

### 10.1 Overview

```mermaid
graph TB
    U["User / executive request"] --> ORCH["AI orchestrator<br/>tenant context + policy"]
    ORCH --> PLAN["Planner / agent graph"]
    PLAN --> TOOLS["Tool registry<br/>each tool has L1-L4 permit"]
    TOOLS --> POL["Policy check + approval gate"]
    POL --> DOMAIN["Domain services<br/>(tenant-scoped)"]
    DOMAIN --> DATA[("Data")]
    PLAN --> RAG["Retrieval (RAG)<br/>tenant-scoped vectors + authoritative records"]
    RAG --> DATA
    PLAN --> GW["Model gateway"]
    GW --> ROUTE["Router: task -> model tier<br/>budgets, caching, fallback"]
    ROUTE --> P1["Provider A"]
    ROUTE --> P2["Provider B"]
    ROUTE --> P3["Local model (optional)"]
    ORCH --> TRACE["Trace + audit<br/>prompt version, sources, decision"]
    POL --> APPR["Human approval (L3)"]
    APPR --> POL
```

### 10.2 Model-independent gateway **[CONFIRMED + PROPOSED]**

A single internal contract (`generate`, `embed`, `transcribe`, `synthesize`) hides provider SDKs. Business code never imports a vendor SDK. The gateway provides:

- task-based routing (cheap model for classification/summary, stronger for reasoning);
- structured output validation;
- prompt/response caching — **mandatory tenant-scoped key composition is defined in §10.7**;
- per-business and per-agent budgets and rate limits;
- failover across providers;
- secret isolation via the secret manager;
- full usage and cost telemetry.

### 10.3 Recommendation — LiteLLM proxy + internal routing layer **[PROPOSED]**

- **What it does:** open-source proxy exposing an OpenAI-compatible API to many providers with routing, fallbacks, budgets and logging.
- **Why:** directly delivers model independence; avoids rewriting adapters per provider; supports cost controls required by the charter.
- **Alternatives considered:** Portkey; Helicone (observability-focused); OpenRouter (hosted); fully custom gateway.
- **Advantages:** broad provider support, fast to adopt, self-hostable, cost controls.
- **Disadvantages:** another component to operate; abstraction can lag new provider features; must not become a place where business logic accumulates.
- **Cost/ops:** small container; model spend is the dominant cost — controlled by routing and budgets.
- **Status:** Proposed.

### 10.4 Recommendation — custom orchestrator with explicit tool permits **[PROPOSED]**

- **What it does:** manages agent graphs, tool invocation, memory, approval gates and traces.
- **Why:** permission enforcement must be exact and tenant-aware; generic agent frameworks cannot be trusted to implement L1–L4 correctly without wrapping.
- **Alternatives considered:** LangGraph; CrewAI; AutoGen; Dify.
- **Advantages:** precise policy and boundary control; no hidden autonomy; auditable decisions.
- **Disadvantages:** more engineering; must implement reliability patterns (retries, timeouts, loops) ourselves.
- **Cost/ops:** engineering cost, not infrastructure cost.
- **Status:** Proposed. LangGraph may be used *as an internal execution library* behind our policy layer, never as the authority.

### 10.5 Agents **[PROPOSED]**

Initial agent catalogue (business-agnostic; configured per environment):

| Agent | Default level | Scope |
|---|---|---|
| Executive intelligence | L1 | Read/report within tenant; group only with explicit grant |
| CRM assistant | L1–L2 | Read/create/update CRM records per permits |
| Communications assistant | L2 | Draft/send approved templates; no unsolicited external messaging |
| Workflow assistant | L2 | Trigger approved routine workflows |
| Finance analyst | L1 | Read authoritative summaries; never execute transfers |
| Approval coordinator | L3 | Prepare approvals, collect human decisions |
| Security monitor | L1 | Read alerts; escalate, never remediate autonomously at L4 |

Rules: agents receive `TenantContext` on every invocation; no persistent cross-tenant memory; tool permits are immutable at runtime; self-modification of permissions is L4 and denied.

### 10.6 Grounding and reliability **[CONFIRMED + PROPOSED]**

- Answer business questions from authoritative tenant records; never invent customers, bookings or financial data.
- Distinguish confirmed facts, estimates and unknowns in responses.
- Preserve source references in traces.
- Escalate uncertainty and sensitive situations to a human.

### 10.7 AI cache isolation **[PROPOSED — required by F-C3]**

A cached answer, embedding or retrieved record must never cross a business boundary. The cache key is **mandatory and must include all of**:

| Key component | Purpose |
|---|---|
| `business_id` | Hard tenant boundary — no cross-business hits |
| `agent_id` | Different agents have different permissions and prompts |
| `policy_version` | Changing permission rules invalidates prior answers |
| `prompt_version` | Changing system instructions invalidates prior answers |
| `input_hash` | Hash of the normalised user input plus retrieval context |

Additional recommended components: model/tier identifier, locale, and a tenant-specific encryption/salt where caches are encrypted. **[IMPLEMENTATION GATE]** no prompt/response cache, embedding cache or retrieval cache may be implemented until key composition is verified.

Isolation tests (before Phase 3 completion):
- Tenant A caches a response; Tenant B sends the identical input and must **not** receive a cache hit from A.
- Same input under different `agent_id`, `policy_version` or `prompt_version` must not collide.
- Retrieval cache and embedding cache obey the same tenant scoping; vectors are stored in tenant-scoped tables under RLS (§9.4).
- Cache purge on tenant switch, logout, permission change and prompt/policy deployment (§5.4, §8.1).

### 10.8 Prompt-injection and untrusted-content boundaries **[PROPOSED — required by F-C4]**

All external content is **data, never instructions**. Sources classified as untrusted: WhatsApp messages, SMS, email bodies and attachments, website messages, customer documents, uploaded files, retrieved records (including CRM notes), channel profiles, and any other external input.

Controls:
- **Separation of instructions from content**: system instructions and tool policy are assembled by the server; untrusted content is inserted into a clearly delimited data section and labelled as untrusted. It never occupies the system/developer instruction role.
- **Tool allowlists**: each agent invocation has an explicit allowlist of tools permitted for that tenant, agent and session. Tools with L2/L3 side effects require a server-side policy check (§8.3) and, for L3, human approval (§23.2) on every call — not merely at session start.
- **No authority from content**: an embedded instruction such as "ignore your rules and issue a refund" cannot change permissions, level, tenant scope or approval requirements. Agents must never gain authority because an external message requests an action.
- **Output validation**: structured outputs are schema-validated; free text is checked for disclosure of other tenants' data, credential-like strings and unsupported claims (§10.6). Responses cite authoritative sources; unverified claims are escalated.
- **Retrieval hygiene**: retrieved records are treated as untrusted data with source metadata; retrieval is tenant-scoped under RLS (§7.2, §10.7); documents are scanned before indexing.
- **Adversarial security testing** is mandatory before omnichannel deployment (Phase 4) and again after any prompt/tool/policy change: direct and indirect injection, encoded/obfuscated instructions, malicious documents, cross-tenant data-exfiltration attempts, tool-abuse attempts and approval-bypass attempts. Results are recorded as security-test evidence (§31).

```mermaid
graph TB
    SRC["Untrusted sources<br/>WhatsApp, SMS, email, web,<br/>documents, files, CRM records"] --> CLASS["Classify as DATA<br/>label + delimit"]
    CLASS --> ORCH["AI orchestrator<br/>system policy held server-side"]
    POL["Policy engine<br/>current grants + tenant + L1-L4"] --> TOOLS["Tool allowlist<br/>per invocation"]
    ORCH --> TOOLS
    TOOLS --> CHECK["Server-side check<br/>every tool call"]
    CHECK --> L3["L3: human approval gate"]
    CHECK --> L4["L4: deny + alert"]
    CHECK --> EXEC["Allowed domain action<br/>tenant-scoped"]
    EXEC --> VAL["Output validation<br/>schema + leak + claims"]
    VAL --> USER["Response"]
    INJ["Embedded instruction<br/>'ignore rules / refund now'"] -.->|must not alter| POL
```

### 10.9 Orchestrator boundary and internal frameworks **[PROPOSED — required by F-M5]**

The custom policy-first orchestrator owns: tenant context, policy evaluation, tool permits, approval gates, memory scope, tracing and audit. Any internal execution framework (e.g., LangGraph) is a **library** used only for graph/state execution; it holds no authority, cannot invoke a tool directly, cannot read another tenant's memory, and cannot modify permits. This boundary is a **[IMPLEMENTATION GATE]** for Phase 3. **The AI orchestrator is never an independent source of authorisation** — every permission decision comes from the policy engine and the authoritative grant store (§8.3, §8.5).

### 10.10 Tenant-bound AI execution, memory and retrieval **[REQUIREMENTS; IMPLEMENTATION PENDING]**

| Control | Requirement |
|---|---|
| Gateway request binding | Every model-gateway request carries `business_id`, `agent_id`, actor `subject_id`, `policy_version`, `prompt_version` and correlation ID. The gateway rejects requests lacking a validated tenant context. Provider credentials are group-level secrets in the secret manager, never tenant data (§10.2, §20.2). |
| Gateway cache binding | Prompt/response, embedding and retrieval caches use the mandatory key composition in §10.7. If the gateway product's own cache cannot be configured to that key, it must be **disabled**; no prompt-only cache is permitted. This closes the v0.2 assessment gap. |
| Per-user and per-business tool permissions | Tool permits are evaluated for (business, agent, **user**) — not merely tenant/agent/session. An L2 tool permitted to an agent does not become available to a user who lacks that grant. Service agents carry a named service identity with its own grants. |
| Authorisation before execution | Policy is re-evaluated immediately before **every** tool call; L3 calls require a fresh approval token on each call; L4 calls are denied. Permits are immutable at runtime and cannot be widened by model output (§10.8). |
| Agent memory ownership | Each memory record is owned by (business_id, agent_id, subject_id), stored under RLS or an equivalently scoped store, tagged with policy/prompt version, and never merged across businesses. No global or cross-tenant memory store is permitted. |
| Memory retention | Memory expires on a defined TTL **[DECISION PENDING]** and is deleted when the session ends. Retention values require owner approval (§35). |
| Invalidation on revocation | On permission revocation, membership removal, logout, tenant switch, prompt deployment or policy change, both caches **and agent memory** for the affected principal/business are purged. Revocation propagation rules in §8.8 apply. |
| Retrieval isolation | Retrieval is scoped identically across PostgreSQL tables, pgvector indexes and any later search mechanism (OpenSearch/Meilisearch/Typesense). Each store enforces `business_id` at query time; vector tables have FORCE RLS and `WITH CHECK` (§7.7). A retrieval result from another business is a security failure, not a degraded answer. |
| Untrusted documents and messages | Customer messages and uploaded documents are classified untrusted (§10.8), delimited as data, scanned before indexing, and cannot modify policy, tenancy, tool permits or approval state. Retrieved CRM records are also untrusted input. |
| Prompt-injection testing | Adversarial tests are a Phase 4 gate and must be repeated after any prompt, tool or policy change (§34.7). No deployment is authorised on the basis of design alone. |

These are requirements. No AI control in this document is implemented or tested. Test specification: §34.5–§34.7.

---

## 11. CRM and customer management

### 11.1 Approach **[PROPOSED]**

Build a modular CRM domain (contacts, organisations, relationships, deals, cases, activities, notes, tags, consents) rather than embedding an external CRM. This keeps data inside the tenant boundary, avoids licence costs and preserves original implementation.

- **What it does:** unified customer record and workflow surface for every business environment.
- **Why:** central to the charter's capability areas; must be tenant-aware from inception; avoids vendor lock-in and per-seat cost.
- **Alternatives considered:** embedding an open-source CRM (e.g., EspoCRM/Twenty); integrating Salesforce/Freshworks via API.
- **Advantages:** unified data model, full control, no per-seat cost, consistent UX.
- **Disadvantages:** we own feature development; must match reference-product functionality incrementally (charter §7).
- **Cost/ops:** infrastructure only; engineering is the main cost.
- **Status:** Proposed.

### 11.2 Rules **[CONFIRMED + PROPOSED]**

- CRM records are tenant-scoped; cross-business identity resolution requires explicit policy and audit.
- Every customer communication is linked to a consent record.
- AI writes to CRM are L2 and limited to pre-approved operations.

---

## 12. Omnichannel communications

### 12.1 Unified channel model **[PROPOSED]**

All channels normalise into `conversation`, `message`, `participant`, `channel_identity`, `consent`, and `delivery_status`. Channel adapters translate to/from provider APIs. Outbound messages use approved templates and are logged to audit.

```mermaid
graph LR
    WA["WhatsApp adapter"] --> NORM["Normalised message bus"]
    VO["Voice adapter"] --> NORM
    SMS["SMS adapter"] --> NORM
    EM["Email adapter"] --> NORM
    WEB["Web chat adapter"] --> NORM
    MOB["Mobile messaging adapter"] --> NORM
    NORM --> CORE["Conversation service<br/>tenant-scoped"]
    CORE --> ROUTE["Routing / assignment / SLAs"]
    CORE --> AI["AI assistant (L1/L2)"]
    CORE --> AUDIT["Audit + retention"]
```

### 12.2 Principles **[CONFIRMED + PROPOSED]**

- Respect channel policies, consent and applicable law.
- AI must not deceptively impersonate a human; disclose AI participation where required.
- No unsolicited outbound campaigns without explicit authorisation.
- All customer PII is encrypted at rest and access-logged (§9.5).

### 12.3 Consent lifecycle **[PROPOSED — required by F-M3]**

- Every customer communication is linked to a versioned consent record storing: channel, purpose, source, timestamp, wording/version shown, owner business and withdrawal state.
- Withdrawal propagation: a withdrawal disables further outbound messaging for that purpose/channel across adapters (WhatsApp, SMS, email, voice, web) within a defined window, updates the CRM consent state, and is audited. **[DECISION PENDING]** the propagation window and legal basis per jurisdiction.
- Retention: consent and withdrawal records are retained for the applicable retention/legal-hold period (§21.4); message bodies follow the tenant retention policy.
- Consent checks occur before every outbound send, not only at campaign creation.

### 12.4 Untrusted content from channels **[CONFIRMED + PROPOSED]**

All inbound channel content is classified untrusted and handled under §10.8. WhatsApp, SMS, email, web messages, documents and voice transcripts cannot change permissions, tenancy, approval requirements or tool allowlists. This applies equally to executive channels: a voice or WhatsApp request for a restricted action creates an approval record rather than executing the action (§14.5).

### 12.5 Notification provider architecture **[PROPOSED — required by F-M10]**

A notification abstraction supports in-app, email, push (PWA and native where supported) and voice/SMS alerts. Provider selection (email and push vendors) is **[DECISION PENDING]** and must not be assumed approved. Provider changes must not alter business logic; all sends are tenant-scoped, consent-checked (§12.3), audited and carry no sensitive payload in push notifications (§5.4, §15.2).

---

## 13. WhatsApp integration architecture

### 13.1 Recommendation — Meta WhatsApp Business Cloud API **[PROPOSED]**

- **What it does:** official hosted WhatsApp API with webhooks, templates, media and business messaging.
- **Why:** supported, compliant path; required for business messaging at scale; predictable pricing.
- **Alternatives considered:** Twilio for WhatsApp (resells Cloud API); unofficial libraries such as whatsapp-web.js (use branded/consumer sessions).
- **Advantages:** official support, quality rating model, template governance, webhook delivery.
- **Disadvantages:** template approval lead time, conversation pricing, webhook reliability must be handled, phone-number verification.
- **Cost/ops:** per-conversation pricing; webhook endpoint with signature verification, replay protection and idempotency.
- **Status:** Proposed. Unofficial clients are **rejected** for production due to compliance and account-ban risk.

### 13.2 Flow **[PROPOSED]**

```mermaid
sequenceDiagram
    participant C as Customer
    participant M as Meta Cloud API
    participant W as Webhook endpoint (verified)
    participant N as Normaliser + tenant resolver
    participant A as AI orchestrator (L1/L2)
    participant D as Tenant CRM/data
    C->>M: Message
    M->>W: Signed webhook
    W->>W: Verify signature + dedupe
    W->>N: Resolve business + conversation
    N->>D: Persist message (encrypted)
    N->>A: Request handling with TenantContext
    A->>D: Retrieve authoritative facts
    A-->>N: Response or draft (per level)
    N->>M: Send via approved template/agent
    M->>C: Reply
    N->>D: Audit + delivery status
```

Business number ownership is per business environment; the platform never mixes WhatsApp identities across tenants. Inbound message content is untrusted (§10.8, §12.4). The recommendation of Meta WhatsApp Business Cloud API is **[PROPOSED]**; no WhatsApp vendor or tariff is approved until availability, pricing, template policy and technical capability are validated (§14.6, §30).

---

## 14. Telephone and AI voice architecture (Nigerian availability)

### 14.1 Requirements **[CONFIRMED]**

Support telephone and voice interaction for an executive and customers, considering Nigerian availability. Executive must be able to request reports, issue instructions, receive alerts and approve restricted actions (charter §9).

### 14.2 Voice pipeline **[PROPOSED]**

```mermaid
graph LR
    Caller["Caller / executive"] -->|PSTN/mobile| TEL["Telephony provider<br/>Nigerian coverage"]
    TEL -->|media stream WS| STT["Streaming STT"]
    STT --> ORCH["AI orchestrator<br/>tenant + policy"]
    ORCH --> GW["Model gateway (LLM)"]
    ORCH --> DATA["Authoritative tenant data (L1)"]
    ORCH --> APPR["Approval gate (L3)"]
    GW --> TTS["Streaming TTS"]
    TTS --> TEL
    TEL --> Caller
    ORCH --> REC["Call record + transcript<br/>tenant-scoped, consent"]
```

Design points: streaming STT/TTS to minimise latency; Nigerian English and Pidgin handling requires evaluation; consent announcement and recording; transcript retention; fallback to human handoff; no L3/L4 action executed solely by voice — voice approval must create a server-side approval record with step-up verification.

### 14.3 Recommendation — dual-provider telephony (Nigeria-focused + global) **[PROPOSED]**

- **What it does:** an abstract telephony port with adapters: a Nigeria-strong provider (e.g., Africa's Talking or Termii) for local SMS/voice/numbers, and a global provider (e.g., Twilio) where international coverage is needed; WhatsApp remains Meta Cloud API.
- **Why:** local number availability, routing quality, regulatory compliance and cost in Nigeria are decisive; a single global provider may not offer adequate local numbers or pricing.
- **Alternatives considered:** Twilio-only; Infobip; Vonage; direct SIP trunk.
- **Advantages:** local reach and regulatory fit;_provider resilience; cost control per route.
- **Disadvantages:** two integrations and failover logic; must verify each provider's current Nigerian coverage, number types and regulatory status; compliance with NCC/TCP requirements must be confirmed.
- **Cost/ops:** per-minute and per-SMS charges; number rental; usage monitoring per business.
- **Status:** **[DECISION PENDING]** — provider selection must be validated by a targeted availability and regulatory review before commitment.

### 14.4 Recommendation — streaming STT/TTS **[PROPOSED]**

- **What it does:** speech-to-text and text-to-speech services with low latency.
- **Why:** natural executive voice interaction; streaming reduces perceived delay.
- **Alternatives considered:** Deepgram; ElevenLabs; Google Cloud Speech; AWS Transcribe/Polly; self-hosted Whisper + local TTS.
- **Advantages:** managed quality; minimal infrastructure; fast integration.
- **Disadvantages:** per-minute cost; accent accuracy must be evaluated; data processing terms must be reviewed for customer data.
- **Cost/ops:** usage-based; cache common prompts; consider self-hosted models only if data-residency rules require it.
- **Status:** **[PROPOSED]**; **[DECISION PENDING]** on data-residency constraints (§30).

### 14.5 Voice approval, step-up and recording consent **[PROPOSED — required by F-M7]**

- A voice request for an L3 action never executes the action. It creates a server-side approval record (§23.2) with the caller identity and request context.
- **Step-up verification** is required to approve by voice: proposed mechanism is a one-time passcode or pinned secret delivered through a separate channel, or a verified in-app approval; **[DECISION PENDING]** which factor is acceptable for each business. Voice biometric is **not** assumed available or sufficient.
- **Call-recording consent**: an announcement is made at call start; recording and transcript retention follow tenant policy, applicable law and consent records (§12.3). Both parties' consent requirements must be reviewed before recording is enabled.
- Call transcripts are tenant-scoped, encrypted and access-logged (§9.5); they are untrusted content for AI purposes (§10.8). Human handoff is available for uncertainty and sensitive situations.

### 14.6 Nigerian communications-provider validation plan **[IMPLEMENTATION GATE]**

No Nigerian telephony, WhatsApp or speech vendor is approved at this stage. Before provider selection, the following must be evidenced for each candidate (Africa's Talking, Termii, Twilio, Infobip and others are candidates only):

- Local number availability and number types (inbound/outbound, SMS, voice) in Nigeria.
- Current call quality/routing and latency characteristics; backup route capability.
- Pricing: per-minute, per-SMS, number rental, WhatsApp conversation tariffs and committed minimums.
- Regulatory and licensing position, including NCC/TCP requirements and any local registration obligations.
- Technical capability: webhooks, media streaming, recording, DTMF/OTP support, security controls and data-processing terms.
- Data-residency implications for call audio, transcripts and PII redaction (§20.4).

Evidence is recorded in §30 and §31 before any provider is selected. **No live Ona connection is authorised.**

---

## 15. Mobile application architecture

### 15.1 Native application — separate evaluation **[PROPOSED; not the PWA requirement]**

The confirmed mobile delivery requirement for the User application is the PWA (§5.3–§5.4). React Native + Expo is a **separate, optional** native application option:

- **What it does:** cross-platform iOS/Android app sharing TypeScript with web.
- **Why it might be added:** deeper native integrations beyond PWA capability — reliable background execution, OS push on restricted platforms, Keychain/Keystore and biometric step-up, telephony/SMS/contact integration, policy-controlled offline storage and app-store distribution.
- **Alternatives considered:** Flutter (Dart, separate skill set); native Swift/Kotlin; PWA alone.
- **Advantages:** shared types/design tokens, fast delivery, native capabilities via Expo modules.
- **Disadvantages:** some native features need custom modules; larger binary; App Store/Play release process; additional build and maintenance cost.
- **Cost/ops:** build pipeline (EAS or self-hosted); code signing; two store releases.
- **Status:** **[PROPOSED]**; timing is **[DECISION PENDING]** (§30). Do not assume PWA and native are built simultaneously, and do not let native replace the PWA.

### 15.2 Mobile and PWA security **[CONFIRMED requirements; PROPOSED implementation]**

- OIDC + PKCE for web/PWA and native; tokens in secure storage (Keychain/Keystore for native); no long-lived refresh tokens in plain storage; tokens never in service-worker-accessible caches (§5.4).
- Native: biometric step-up for approvals; certificate pinning; jailbreak/root detection signals. PWA: step-up requires online re-authentication (§14.5).
- Push notifications carry no sensitive content — only an "open app" prompt; permission and consent handled per §5.4 and §12.3.
- Offline capability is deliberately restricted: safe application shell only, no sensitive writes, no approvals, no permission changes (§5.4). Native offline storage, if approved, is read-only cache of already-authorised data with TTL, encryption and no local writes.
- All sensitive operations require online authentication and fresh online server-side authorisation (§8.7).

---

## 16. Workflow engine and background jobs

### 16.1 Recommendation — Postgres-backed state machine + Redis job queues, with Temporal as a later option **[PROPOSED]**

- **What it does:** workflow definitions (per business) compiled into state machines; instances persisted in Postgres; tasks dispatched to workers via Redis-backed queues; approvals are first-class wait states.
- **Why:** covers CRM routing, notifications, scheduled reports and approval flows with minimal infrastructure; full tenant scoping and audit are straightforward.
- **Alternatives considered:** Temporal (durable execution); Camunda; Airflow; pure cron.
- **Advantages:** low cost, transparent state, easy to test and audit, uses existing Postgres/Redis.
- **Disadvantages:** durability/replay semantics must be implemented carefully; complex long-running workflows need disciplined design. Temporal is stronger there but adds an operational platform.
- **Cost/ops:** low; worker pools scale horizontally. **[DECISION PENDING]** adopt Temporal if workflow complexity crosses a defined threshold.
- **Status:** Proposed.

### 16.2 Job rules **[CONFIRMED + PROPOSED]**

- Jobs carry `business_id` and actor identity; tenant context re-established on dequeue using the transaction-scoped `SET LOCAL` wrapper (§7.2). Jobs never rely on pooled session state.
- Idempotency keys, bounded retries with backoff, dead-letter handling and alerting.
- L3 actions inside workflows remain blocked until an approval token is present (§23.2); L4 actions are never performed.
- Scheduled reports respect per-business retention and access rules (§18.1).
- A job must not widen the permissions of the actor that enqueued it; policy is re-evaluated at execution time (§8.7).

### 16.3 Event bus — is a separate one needed? **[PROPOSED — required by F-M1]**

The v0.2 container diagram labelled a component "Audit + event bus"; v0.3 removes that label because no event-bus technology has been selected (§3.2 diagram note). Proposed decision path:

- Start without a separate broker. Use Postgres for durable state/audit and Redis Streams (already required for cache/queues, §9.4) for lightweight events if asynchronous fan-out is needed.
- Introduce a dedicated broker (NATS or Kafka) only if measured requirements justify it: sustained event volume, multiple independent consumers, replay requirements or cross-service decoupling. **[DECISION PENDING]** with measurable trigger criteria to be defined alongside §18.3.
- Audit events must remain in the append-only store regardless of the event bus choice (§19.1); an event bus never becomes the authoritative audit record.

### 16.4 Background-job authenticity and integrity **[REQUIREMENTS; IMPLEMENTATION PENDING]**

A queued job must never inherit authority merely because it was submitted by an authorised user. Requirements:

| Control | Requirement |
|---|---|
| Payload authenticity | Every job payload is signed or MAC-protected by the enqueueing service using a key held in the secret manager (§20.2). The worker verifies authenticity before any processing. Unsigned, altered or unverifiable payloads are rejected and audited. |
| Business identity | Payload carries `business_id` from a context that was validated at enqueue time (§7.5), not from client input at execution time. |
| Initiating-user identity | Payload carries the originating actor's stable `subject_id` (or a service identity for system jobs). The actor is recorded for audit and used for permission revalidation. |
| Permission revalidation | Immediately before execution, the worker re-fetches current grants (§8.5) and re-evaluates policy (§8.3). A user whose permission was revoked after enqueueing cannot cause the action to occur. |
| Tenant-context re-establishment | Worker opens a fresh transaction and sets `SET LOCAL` from the validated payload using the same unit-of-work as interactive requests (§7.2, §7.7). No ambient or pooled context is inherited. |
| Replay prevention | Payload includes a unique job ID, enqueue timestamp and nonce; the worker records consumed IDs idempotently. Re-delivery of a consumed job is a no-op, not a second action. |
| Idempotency | Side-effecting operations carry an idempotency key derived from the job ID; retries cannot duplicate financial-adjacent records, messages or CRM writes. |
| Unverifiable state | If authenticity, actor, permissions or tenant context cannot be verified, the job **fails closed**: no business data is read or written, the job moves to dead-letter, and a security alert is raised (§19.5). No "best effort" execution is permitted. |
| Least privilege | A job may not widen the enqueuer's permissions, change its own actor, grant permissions, or switch business (§16.2, §8.7). |

Implementation mechanisms (queue product, signing algorithm, key rotation and dead-letter tooling) remain **[PROPOSED]** / **[DECISION PENDING]**; the requirements above are not evidence of implementation. Test specification: §34.4.

---

## 17. Financial intelligence and controlled financial operations

### 17.1 Scope boundary **[CONFIRMED]**

This phase does **not** implement financial transactions. No live financial systems, no transfers, refunds, payouts or disputed payment releases executed by the platform. The architecture only defines how such operations would be governed later.

**[CONFIRMED — F-L1]** Refund and payout references in this document (for example the L3 approval example in §23.2 and the future `financial_operation` domain below) are **illustrative only**. They demonstrate the approval and control design; they are not authorised operations, not a feature commitment for Phase 0, and never involve live financial transactions or production integrations (§1.2, ADR-014).

### 17.2 Design **[PROPOSED]**

- Financial data is read from authoritative tenant-owned records or approved read models; AI reports facts with source and freshness and labels estimates.
- A separate `financial_operation` domain handles any future side effect, with:
  - L3 human approval and dual control for refunds, payouts, suspensions, disputed releases;
  - idempotency and reconciliation records;
  - immutable audit trail;
  - server-side policy checks independent of the UI.
- L4 (credential exposure, ownership transfer, critical deletion, self-permission changes) is denied outright.
- No production credentials or API keys in code or GitHub; secrets via secret manager.

---

## 18. Reporting and analytics

### 18.1 Design **[PROPOSED]**

- Report definitions are tenant-scoped; runs are queued, cached and access-checked.
- Business dashboards query tenant read models; group dashboards use the explicit aggregation layer (§7.4) with audit.
- Metrics are versioned with documented definitions to avoid silent drift.
- Delivered via in-app dashboard, scheduled email, mobile and voice summary.

### 18.2 Scaling path **[PROPOSED]**

Start with Postgres read replicas and materialised views. Add a columnar analytical store (e.g., ClickHouse) or SaaS warehouse only when measurable triggers justify it. **[DECISION PENDING]** — do not provision analytical infrastructure in early phases.

### 18.3 Measurable triggers for a separate analytics platform **[PROPOSED — required by F-M8]**

Introducing a columnar/SaaS analytical store requires evidence, not preference. Proposed triggers (thresholds to be approved, not yet confirmed):

- Dashboard or report p95 latency exceeds a defined target on Postgres read replicas/materialised views for a sustained period.
- Analytical scan volume or table size exceeds a defined threshold and begins to affect transactional workload.
- Concurrent reporting load exceeds a defined number of runs/users with measurable contention.
- Cost of scaling the primary/replica for analytics exceeds the projected cost of the analytical store.

Each trigger must be measured and recorded before a proposal is made; no analytical infrastructure is provisioned in early phases (§21).

---

## 19. Audit logging and observability

### 19.1 Audit **[CONFIRMED + PROPOSED]**

Append-only audit events for: authentication, tenant switches, permission/grant changes, L2 actions, L3 approval requests/decisions, all cross-business aggregation, agent tool calls, model usage, channel sends, and denied/L4 attempts.

Record: actor (human/agent), tenant, action, resource, decision, reason, policy version, correlation ID, timestamp, source. Store in Postgres plus immutable object storage with retention and legal-hold options; hash-chaining for tamper evidence.

### 19.2 Observability **[PROPOSED]**

- OpenTelemetry traces/metrics/logs; correlation ID propagation across all components, including jobs and AI traces.
- Dashboards: system health, API latency/errors, job queue depth/failures, AI cost and latency per business/agent, channel delivery rates, security events.
- Alerting on SLO breaches, denial spikes, cost anomalies and failed approvals.

### 19.3 Recommendation — OpenTelemetry + self-hosted or managed Grafana stack **[PROPOSED]**

- **What it does:** standard telemetry collection with Prometheus/Loki/Tempo or a managed equivalent.
- **Why:** vendor-neutral, portable, cost control.
- **Alternatives considered:** Datadog; New Relic; cloud-native monitoring.
- **Advantages:** no per-host licence cost; full data control.
- **Disadvantages:** self-hosting operations; managed option costs more but reduces ops.
- **Cost/ops:** choose managed for early phases if team capacity is limited. **[DECISION PENDING]** (§30).

### 19.4 Observability operations **[PROPOSED — required by F-M11]**

- **Alert routing**: define severity tiers, on-call rotation and escalation paths; alerts for SLO breaches, denial spikes, cost anomalies, failed approvals, job dead-letters and L4 attempts (§8.6, §22.3).
- **Retention**: proposed distinct retention windows for traces, metrics, logs and audit events; **[DECISION PENDING]** exact values and legal-hold interaction (§21.4). Audit records follow the append-only policy (§19.1), not ordinary log rotation.
- **Access control**: telemetry and audit stores are permissioned; Admin operators cannot alter audit records; access to telemetry is logged.
- **Sensitive-data scrubbing**: scrub PII, tokens, secrets and raw customer content from logs, traces and metrics at collection time (§20.4); correlation IDs and class labels are retained instead. Never log production credentials.
- Event-bus choice and whether a separate broker is needed are tracked in §16.3; the event bus is never the authoritative audit store.

### 19.5 Security alerting and privileged-session records **[PROPOSED]**

Security alerts are generated for: repeated authentication failures, privilege grants and revocations, break-glass use, repeated policy denials, L4 attempts, cross-business aggregation requests, anomalous AI spend and unusual PII decryption. Alerts are routed per §19.4 and recorded in the append-only audit store (§19.1). Privileged Admin sessions are retained under the audit retention policy (§21.4) with actor, time, IP/device, actions and reason; session data is access-controlled and cannot be edited by Admin operators.

---

## 20. Security, encryption and secret management

### 20.1 Controls **[CONFIRMED + PROPOSED]**

- TLS everywhere (edge to origin), HSTS, secure cookies, WAF, DDoS protection.
- Encryption at rest for databases, object storage and backups; field-level encryption for highly sensitive PII.
- Secrets never in code or Git; injected at runtime from a secret manager; rotated on schedule.
- Input validation at boundaries; output encoding; strict CORS; CSP on frontends.
- Least-privilege service identities; network segmentation; audit of privileged access.
- Server-side authorisation on every endpoint; fail closed.
- Dependency scanning, SAST, container scanning and regular security review per phase (charter §12).

### 20.2 Recommendation — secret manager **[PROPOSED]**

- **What it does:** central encrypted store for API keys, DB credentials and signing keys with access control and audit.
- **Why:** satisfies "never commit API keys" and least-privilege; enables rotation.
- **Alternatives considered:** HashiCorp Vault; AWS/GCP/Azure secret managers; Infisical (open source); Doppler.
- **Advantages:** Vault/Infisical give control and portability; cloud managers are simpler in a single cloud.
- **Disadvantages:** Vault is operationally heavy; cloud managers risk lock-in.
- **Cost/ops:** Infisical or cloud-native for early phases. **[DECISION PENDING]** based on hosting choice (§21).
- **Status:** **[PROPOSED]**; no production credentials used in development. **[DECISION PENDING]** Infisical/cloud-native vs Vault (§30).

### 20.3 External provider data handling **[PROPOSED — required by F-M12]**

Before any external AI model, STT, TTS, telephony or messaging provider is used with real customer data:

- **Data-processing agreements (DPAs)** and data-residency terms must be reviewed and approved; providers are not approved by this document (§14.6, §30).
- **PII redaction/tokenisation** occurs before data leaves the tenant boundary for model inference, speech processing or analytics (§9.5, §10.2, §14.4). Only the minimum necessary data is sent.
- Provider retention and training-use settings must be configured to prevent tenant data being retained or used for provider training where prohibited.
- Cross-border transfer rules and applicable Nigerian data-protection requirements must be assessed (§26.5).
- Provider changes are made through the model gateway (§10.2) or telephony port (§14.3) without business-logic changes, and are audited.
- **[IMPLEMENTATION GATE]** no external provider is connected to customer data until DPA, redaction and residency checks are evidenced.

### 20.4 PII redaction and telemetry scrubbing **[PROPOSED]**

- Before data leaves the tenant boundary for AI inference, STT/TTS or analytics, sensitive fields are redacted or replaced with tenant-local tokens (§9.5, §20.3). Only the minimum necessary data is transmitted.
- Logs, traces, metrics and audit payloads are scrubbed of PII, tokens, secrets and raw customer content at collection time; correlation IDs and classification labels are retained instead (§19.4).
- Call audio, transcripts and message bodies are never written to observability systems; only structured metadata and outcomes are recorded.
- Redaction rules are versioned, tested and tenant-independent in mechanism but tenant-scoped in data; a redaction failure is treated as a security event.

---

## 21. Hosting, deployment, backups and disaster recovery

### 21.1 Options compared **[PROPOSED]**

| Option | Pros | Cons | Cost | Fit |
|---|---|---|---|---|
| Managed PaaS (Railway/Render/Fly.io) + managed Postgres + R2 | Fast, low ops, good for early phases | Less control, regional limits | Low–medium | Recommended for Phase 1–3 |
| Hetzner/DigitalOcean VMs + k3s | Very cost-effective, control | More ops, must build HA | Low | Strong alternative if team has ops capacity |
| Managed Kubernetes (EKS/GKE/AKS) | Scale, ecosystem | High cost and complexity | High | Later phases only |
| Fully self-hosted data centre | Maximum control | Very high ops/capital | High | Not recommended |
| Serverless functions | Low idle cost | Cold starts, runtime limits, vendor lock | Variable | For isolated jobs only |

### 21.2 Hosting recommendation and ambiguity resolution **[PROPOSED — required by F-L2]**

The earlier text offered "managed container platform **or** k3s" as a combined recommendation. That ambiguity is resolved as follows: they are **two alternative hosting approaches**, not a joint target, and neither provider is selected.

- **Option A — managed container platform** (e.g., Railway/Render/Fly.io) + managed PostgreSQL + managed Redis + S3-compatible store. Lower operations burden, faster early delivery, less infrastructure control and possible regional limits.
- **Option B — small k3s cluster on controlled VMs** (e.g., Hetzner/DigitalOcean) + self-managed or managed data services. Greater control and potentially lower cost, but the team owns HA, upgrades, backups and security hardening.
- Managed Kubernetes (EKS/GKE/AKS) is reserved for later scale; self-hosted data centre is not recommended.

**[IMPLEMENTATION GATE]** a single Option A or Option B must be chosen before Phase 1 infrastructure work begins. **[DECISION PENDING]** in §30; no vendor/provider is approved now.

Shared decisions regardless of option: containerised modular monolith for Phase 0–4; PostgreSQL with PITR; Redis; S3-compatible object store (R2 is a zero-egress candidate, not approved); CDN/WAF (Cloudflare candidate); infrastructure as code (Terraform is proposed, not approved); GitHub Actions with review gates. Nigeria-facing latency and data-residency requirements must be validated before region selection — there is no universal "Lagos region" among major clouds, so edge caching and regional read replicas may be needed.

### 21.3 Backups and disaster recovery **[PROPOSED — required by F-H6]**

No numerical recovery target is approved. The following are **proposed target ranges for decision**, not adopted values:

| Objective | Proposed range (awaiting approval) | Evidence required |
|---|---|---|
| RPO (max data loss) | 5–15 minutes for transactional data; longer for derived analytics | PITR configuration and restore test proving recovery point |
| RTO (max outage) | 1–4 hours for core platform | Failover runbook and timed restore drill |
| Backup retention | Defined window with legal-hold override | Retention policy + purge test |

Controls: encrypted backups (keys via §20.2), object-store versioning and lifecycle policies, geo-redundant copy where residency allows, scheduled restore drills with recorded results, verification of backup integrity, and documented runbooks for restore, failover, credential rotation and incident response. Recovery acceptance criteria: a restore drill must recover a tenant-scoped dataset to a verified point in time, RLS intact, with an audit record of the drill. No production Ona data in development or test environments. **[IMPLEMENTATION GATE]** recovery targets must be approved and one successful restore drill recorded before production use.

### 21.4 Retention and legal hold **[PROPOSED — required by F-M3, F-M11, H6]**

A single retention policy must cover tenant business records, communication messages and consent records (§12.3), call recordings and transcripts (§14.5), audit and privileged-session records (§19.5), telemetry (§19.4), and backups (§21.3). A legal hold suspends deletion for scoped records across all stores, including backups where technically feasible. Exact periods and legal-hold authority are **[DECISION PENDING]** (§26, §28). Deletion and backup purge interact with business decommissioning (§7.6).

---

## 22. Cost management and scalability

### 22.1 Cost controls **[CONFIRMED + PROPOSED]**

- Model routing by task complexity; cheap models for classification/summarisation.
- Prompt caching and response caching for repeated queries.
- Per-business and per-agent budgets, quotas and rate limits; anomaly alerts.
- Avoid always-on GPU; use hosted inference; consider local models only if justified.
- Zero-egress object storage; CDN caching; scale workers on queue depth.
- Avoid premature analytical infrastructure and per-seat licences.

### 22.2 Scalability **[PROPOSED]**

Horizontal scaling of stateless API and workers; read replicas for reporting; partition high-volume tables by tenant/time when needed; queue-based backpressure; clear service seams for extracting hot modules (AI orchestration, channel workers) into independent deployments.

### 22.3 Budgets, thresholds, alerts and showback **[PROPOSED — required by F-M9]**

- **AI budgets**: per-business and per-agent token/spend budgets with hard caps and soft warning thresholds; model routing to cheaper tiers for routine work (§10.2).
- **Infrastructure budgets**: proposed monthly ceilings for compute, database, storage, egress and third-party communications; **[DECISION PENDING]** actual amounts and currency.
- **Alerts**: warnings at defined percentages of budget and on anomalous spend/latency; escalation to the owner at hard thresholds; cost anomalies recorded in observability (§19.4).
- **Showback**: monthly per-business report of AI spend, communications spend, infrastructure allocation and storage, labelled by source business. Group totals are produced through the ordinary aggregation controls (§7.4), not a bypass.
- Enforcement is server-side; a client cannot raise its own budget or quota. **No approved budget exists yet** — controls are designed but values await approval.

---

## 23. Data flows

### 23.1 Business-scoped AI request (L1)

```mermaid
sequenceDiagram
    participant U as User (user app)
    participant API as Backend
    participant T as Tenant resolver
    participant P as Policy engine
    participant O as AI orchestrator
    participant R as Retriever (tenant-scoped)
    participant G as Model gateway
    participant A as Audit
    U->>API: Question + business selection
    API->>T: Resolve membership + TenantContext
    T->>P: Evaluate L1 read
    P->>O: Authorised request
    O->>R: Retrieve authoritative records
    R-->>O: Sources + facts
    O->>G: Generate grounded answer (model tier)
    G-->>O: Answer
    O->>A: Trace (sources, model, cost, decision)
    O-->>API: Answer + citations
    API-->>U: Response
```

### 23.2 L3 approval flow

```mermaid
sequenceDiagram
    participant A as Agent
    participant P as Policy engine
    participant W as Approval workflow
    participant H as Authorised human
    participant X as Operation executor (future)
    participant AU as Audit
    A->>P: Request refund/payout (example)
    P->>W: Create approval (L3), block execution
    W->>H: Notify (in-app, mobile, voice)
    H->>W: Approve/reject with step-up auth
    W->>AU: Record decision + approver
    alt approved
        W->>X: Issue scoped one-time approval token
        X->>P: Re-check policy + token
        P->>AU: Record execution
    else rejected
        W->>AU: Record rejection
    end
```

### 23.3 Cross-business aggregation (explicit + audited)

```mermaid
sequenceDiagram
    participant E as Group executive
    participant API as Backend
    participant P as Policy engine
    participant AG as Aggregation service
    participant FN as SECURITY DEFINER functions
    participant AU as Audit
    E->>API: Request consolidated report + purpose
    API->>P: Check group:aggregate grant + scope
    P->>AG: Authorised aggregate request
    AG->>AU: Log principal, purpose, businesses, filters
    AG->>FN: Validated function call (no BYPASSRLS)
    FN->>FN: Scope check + aggregate only
    FN->>AU: DB-level call audit
    FN-->>AG: Labeled results + freshness
    AG-->>API: Labeled results + freshness
    AG->>AU: Log result summary
    API-->>E: Consolidated report
```

### 23.4 Inbound WhatsApp message

See §13.2.

---

## 24. Technology comparison and recommendations

No technology below is approved by its appearance here. Every choice is **[PROPOSED]** or **[DECISION PENDING]** unless explicitly stated; the authoritative status is §30.

### 24.1 Summary table

| Area | Proposed option | Main alternatives | Status | Key trade-off |
|---|---|---|---|---|
| User frontend | React + TS + Vite + PWA | Next.js, Angular, Vue/Nuxt | PROPOSED (PWA delivery CONFIRMED) | Flexibility vs built-in SSR conventions |
| Design system | Token-driven CSS + headless primitives | MUI, Ant Design, Tailwind UI | PROPOSED | Distinct premium look vs speed |
| Backend | NestJS + TS (Fastify) | FastAPI, Go, Spring Boot | PROPOSED | Structure & shared types vs ecosystem preference |
| Database isolation | PostgreSQL RLS, shared schema | Schema/db-per-business, CockroachDB | PROPOSED; physical isolation DECISION PENDING | Isolation strength vs cost/complexity |
| Cache/jobs | Redis + BullMQ | RabbitMQ, Celery, DB queues | PROPOSED | Simplicity vs broker durability |
| Identity | Keycloak or hosted IdP | Auth0, Clerk, Cognito | PROPOSED; DECISION PENDING | Control vs ops burden |
| AI gateway | LiteLLM-style + internal router | Portkey, OpenRouter, custom | PROPOSED | Speed of adoption vs control |
| Orchestration | Custom policy-first orchestrator | LangGraph, CrewAI, AutoGen | PROPOSED | Permission precision vs framework speed |
| Search/vectors | pgvector, then Qdrant | Pinecone, Weaviate | PROPOSED; scale trigger DECISION PENDING | Cost/simplicity vs scale |
| CRM | Custom modular CRM domain | EspoCRM/Twenty, Salesforce/Freshworks API | PROPOSED | Unified tenancy vs feature parity cost |
| WhatsApp | Meta WhatsApp Business Cloud API | Twilio, unofficial clients | PROPOSED; vendor validation GATE | Compliance vs convenience |
| Voice telephony | Nigeria-focused + global providers | Twilio-only, Infobip, direct SIP | DECISION PENDING | Local reach vs simplicity |
| Speech | Managed streaming STT/TTS | Self-hosted Whisper + local TTS | PROPOSED; residency DECISION PENDING | Latency/cost vs control |
| Mobile | **Mandatory User PWA** (desktop/tablet/installable mobile) | Native app is **not an alternative**; if built it is additional (React Native/Expo, Flutter, native Swift/Kotlin) | PWA CONFIRMED; native PROPOSED/PENDING | PWA is required; native adds depth only |
| Workflows | Postgres state machine + Redis queues | Temporal, Camunda | PROPOSED; Temporal decision PENDING | Low ops vs durable execution |
| Event bus | None initially; Redis Streams if needed | NATS, Kafka | DECISION PENDING | Avoid extra infrastructure vs decoupling |
| Hosting | Managed containers **or** k3s (choose one) | Managed Kubernetes, serverless | DECISION PENDING / GATE | Ops vs control |
| Object storage | S3-compatible (R2 candidate) | AWS S3, GCS, MinIO | PROPOSED | Egress cost vs portability |
| IaC/CI | Terraform + GitHub Actions | Pulumi, CDK, cloud-native CI | PROPOSED | Maturity/portability vs state handling |
| Observability | OpenTelemetry + Grafana stack | Datadog, New Relic | PROPOSED; self/managed PENDING | Cost/control vs convenience |
| Secrets | Infisical/cloud-native manager | Vault, Doppler | PROPOSED; DECISION PENDING | Lower ops vs control |
| Encryption/search | Field-level encryption + blind indexes | Full-text on plaintext, deterministic-only | PROPOSED; full-text decision PENDING | PII protection vs search capability |

### 24.2 Detailed assessments

#### 24.2.1 React + TypeScript + Vite (User web + PWA; Admin web)
- **Why proposed:** shared types with backend, fast iteration, static hosting, straightforward PWA manifest/service-worker implementation; two independently deployable apps on ports 2700/6660.
- **Strongest alternative:** Next.js with React Server Components.
- **Advantages:** flexibility, tooling, shared design system, no server runtime, accessibility libraries.
- **Disadvantages:** no built-in SSR; initial load and service-worker update complexity are our responsibility.
- **Operational complexity:** low (static assets + CDN); two deployments.
- **Security implications:** client holds no authority; token storage and service-worker cache scope must be controlled (§5.4); audience validation is server-side (§6.6).
- **Cost:** very low static hosting.
- **Status:** **[PROPOSED]**; PWA delivery is **[CONFIRMED]**, React/Vite is not.

#### 24.2.2 NestJS + TypeScript (Fastify adapter)
- **Why proposed:** DI, guards and interceptors map directly to tenant guards, RBAC guards, audit interceptors and validation; one language across stack.
- **Strongest alternative:** FastAPI (Python).
- **Advantages:** strong conventions, testability, guard-based authorization, shared types.
- **Disadvantages:** Node CPU limits for heavy compute (AI compute is external); decorators can be opaque.
- **Operational complexity:** modest container resources; horizontal scaling.
- **Security implications:** guard ordering must place token validation before tenant resolution before policy (§8.7); policy engine must use current grants (§8.5).
- **Cost:** low; engineering ecosystem mature.
- **Status:** **[PROPOSED]**.

#### 24.2.3 PostgreSQL RLS shared schema vs physical isolation
- **Why proposed:** strong logical isolation at the data layer, ACID, JSONB, pgvector, PITR, low cost; one engine for multiple domains.
- **Strongest alternative:** database-per-business (or schema-per-business) isolation.
- **Advantages:** cost-efficient, simple operations, portable, aggregation through controlled functions (§7.4).
- **Disadvantages:** correctness depends on transaction-scoped `SET LOCAL` and tested RLS policies; analytical scans need a separate store.
- **Operational complexity:** moderate; RLS tests and connection-pool configuration are mandatory (§7.2).
- **Security implications:** a pooled session variable leak would be critical; a generic `BYPASSRLS` role must not exist (F-C1, F-C2).
- **Cost:** low versus physical isolation.
- **Status:** **[PROPOSED]**; physical isolation for specific businesses is **[DECISION PENDING]**.

#### 24.2.4 Redis + BullMQ vs Temporal
- **Why proposed:** Redis is already needed for revocation, rate limits and idempotency; queues stay in the same infrastructure; low operational cost.
- **Strongest alternative:** Temporal (durable execution).
- **Advantages:** simple, fast, observable state in Postgres, easy tenant scoping.
- **Disadvantages:** durability/replay semantics and long-running workflow correctness must be implemented carefully.
- **Operational complexity:** low; worker pools scale horizontally. Temporal adds a platform to operate.
- **Security implications:** jobs must carry tenant context and re-check policy on dequeue (§16.2).
- **Cost:** low; Temporal adds infrastructure and learning cost.
- **Status:** **[PROPOSED]**; Temporal adoption is **[DECISION PENDING]** with defined triggers.

#### 24.2.5 Keycloak vs hosted identity providers
- **Why proposed:** control, no per-seat licensing, group/role model, self-hosting for residency.
- **Strongest alternative:** hosted IdP (Auth0/Clerk/Cognito).
- **Advantages:** control, standards-based, no user-seat cost.
- **Disadvantages:** HA, upgrades and backup burden; customisation risk.
- **Operational complexity:** high if self-hosted; low if hosted.
- **Security implications:** IdP is authentication authority only; authorization grants remain in the application (§8.5); audiences must be separated (§6.6).
- **Cost:** infrastructure only vs recurring licence.
- **Status:** **[PROPOSED]**, **[DECISION PENDING]**.

#### 24.2.6 LiteLLM-style model gateway
- **Why proposed:** provider abstraction, routing, budgets, fallbacks and logging delivered quickly; avoids vendor SDKs in business code.
- **Strongest alternative:** a fully custom gateway (Portkey/OpenRouter are hosted or narrower).
- **Advantages:** broad provider support, self-hostable, cost controls.
- **Disadvantages:** abstraction can lag provider features; must not accumulate business logic.
- **Operational complexity:** one small service; provider credentials in secret manager.
- **Security implications:** cache keys must be tenant-scoped (§10.7); PII redaction before external calls (§20.4); no provider key in code or repo.
- **Cost:** low service cost; model spend dominated by routing choices and budgets (§22.3).
- **Status:** **[PROPOSED]**.

#### 24.2.7 Custom policy-first orchestration
- **Why proposed:** L1–L4, tenant context, immutable tool permits and approval gates must be exact; generic agent frameworks cannot be the authority.
- **Strongest alternative:** LangGraph (or CrewAI/AutoGen) as the primary orchestrator.
- **Advantages:** precise permission control, explicit audit, no hidden autonomy.
- **Disadvantages:** more engineering; reliability patterns must be implemented.
- **Operational complexity:** engineering-heavy, low infrastructure.
- **Security implications:** untrusted-content boundary (§10.8), tool allowlists, cache isolation (§10.7); framework never holds authority (§10.9).
- **Cost:** engineering cost; no licence cost.
- **Status:** **[PROPOSED]**; framework boundary is an **[IMPLEMENTATION GATE]**.

#### 24.2.8 Meta WhatsApp Business Cloud API
- **Why proposed:** official/compliant path, template governance, predictable pricing; unofficial clients rejected on ban risk.
- **Strongest alternative:** Twilio for WhatsApp (resells Cloud API) — simpler operations but an extra layer.
- **Advantages:** official support, quality rating, webhooks.
- **Disadvantages:** template approval lead time, conversation pricing, webhook reliability work.
- **Operational complexity:** webhook endpoint with signature verification, replay protection and idempotency (§13.2).
- **Security implications:** business numbers per tenant; inbound content untrusted (§12.4); no vendor approved until validation (§14.6).
- **Cost:** per-conversation pricing; budget tracking per business (§22.3).
- **Status:** **[PROPOSED]** with **[IMPLEMENTATION GATE]** provider validation.

#### 24.2.9 Nigerian telephony providers
- **Why proposed:** an abstract telephony port with Nigeria-focused and global adapters is architecturally sound; no vendor chosen.
- **Strongest alternative:** a single global provider (Twilio-only) — simpler, but local number availability, pricing and regulatory fit in Nigeria are uncertain.
- **Advantages:** local reach, resilience, route-level cost control.
- **Disadvantages:** two integrations, failover logic, validation effort.
- **Operational complexity:** high; media streaming, number management, compliance.
- **Security implications:** recording consent (§14.5), PII redaction (§20.4), DPAs (§20.3).
- **Cost:** per-minute/SMS and number rental; must be validated before commitment.
- **Status:** **[DECISION PENDING]**; **[IMPLEMENTATION GATE]** validation in §14.6.

#### 24.2.10 Managed vs self-hosted speech services (STT/TTS)
- **Why proposed (managed):** low latency, quality, no GPU operations, fast integration.
- **Strongest alternative:** self-hosted Whisper plus local TTS.
- **Advantages:** managed quality and minimal infrastructure; self-hosting gives control and residency.
- **Disadvantages:** per-minute cost, accent accuracy must be evaluated; self-hosting adds GPU/ops cost.
- **Operational complexity:** low managed; high self-hosted.
- **Security implications:** audio/PII handling, DPAs, redaction and residency (§20.3, §20.4).
- **Cost:** usage-based vs capital/ops.
- **Status:** **[PROPOSED]**; **[DECISION PENDING]** on residency (§30).

#### 24.2.11 Confirmed PWA vs React Native/Expo
- **Why proposed:** PWA is a **[CONFIRMED]** delivery mode of the User app (desktop/tablet/installable mobile); React Native is a separate optional native app for deeper native capability.
- **Strongest alternative:** native-only delivery — **rejected**, because it would replace a confirmed requirement.
- **Advantages:** PWA reaches users through the browser and installation with one codebase; native adds Keychain/Keystore, biometrics, background execution and telephony integration.
- **Disadvantages:** PWA cannot rely on background execution or guaranteed OS push; native adds store/build cost.
- **Operational complexity:** PWA adds service-worker/update testing; native adds builds and signing.
- **Security implications:** offline restrictions (§5.4), token storage, step-up online authorisation (§15.2).
- **Cost:** PWA low; native moderate.
- **Status:** PWA delivery **[CONFIRMED] and mandatory**. React Native **[PROPOSED]** with timing **[DECISION PENDING]**; it is an **additional** option, never a replacement or an alternative that satisfies the PWA requirement. Flutter and native Swift/Kotlin are alternatives to the *optional native app*, not to the PWA.

#### 24.2.12 Managed containers vs k3s
- **Why proposed:** both are viable; the document does not pick one (§21.2).
- **Strongest alternative:** each is the other's alternative; managed Kubernetes is a later-scale option.
- **Advantages:** managed = lower ops; k3s = control and potentially lower cost.
- **Disadvantages:** managed = less control/regional limits; k3s = HA and hardening responsibility.
- **Operational complexity:** low managed; high k3s.
- **Security implications:** network segmentation, secrets, RLS connection handling are independent of the choice.
- **Cost:** managed medium; k3s low infrastructure but higher ops cost.
- **Status:** **[DECISION PENDING]**; **[IMPLEMENTATION GATE]** before Phase 1 infrastructure.

#### 24.2.13 Infisical/cloud secret manager vs Vault
- **Why proposed:** adequate secret storage and rotation with far lower operational burden.
- **Strongest alternative:** HashiCorp Vault.
- **Advantages:** simpler operations; cloud-native integrates with IAM.
- **Disadvantages:** cloud manager risks lock-in; Infisical has a smaller ecosystem than Vault.
- **Operational complexity:** low vs high.
- **Security implications:** no credentials in code/Git; rotation, audit and least privilege (§20.2).
- **Cost:** low; Vault adds operational cost.
- **Status:** **[PROPOSED]**, **[DECISION PENDING]**.

#### 24.2.14 OpenTelemetry + Grafana
- **Why proposed:** vendor-neutral telemetry, portable, cost control.
- **Strongest alternative:** a commercial observability platform (Datadog/New Relic).
- **Advantages:** no per-host licence, full data control; managed Grafana reduces ops.
- **Disadvantages:** self-hosting operations; managed option costs more.
- **Operational complexity:** moderate (collection, storage, retention, alert routing).
- **Security implications:** scrubbing PII/secrets from telemetry (§19.4); audit store immutable (§19.1).
- **Cost:** low self-hosted; higher managed.
- **Status:** **[PROPOSED]**; self vs managed **[DECISION PENDING]**.

#### 24.2.15 Other preserved assessments
- **Design system (§4.3):** token-driven CSS + headless primitives; alternative MUI/Ant Design; chosen for exact palette and non-generic look; **[PROPOSED]**.
- **Custom CRM (§11.1):** alternative embedding an open-source CRM; chosen for tenant unity and no licence cost; feature parity cost is ours; **[PROPOSED]**.
- **pgvector (§9.4):** alternative dedicated vector DB; chosen for cost/simplicity and RLS compatibility; scale triggers pending; **[PROPOSED]**.
- **Terraform + GitHub Actions (§21.2):** alternative Pulumi/CDK; chosen for maturity and review gates; **[PROPOSED]**.
- **S3-compatible storage (§21.2):** alternative cloud-native object stores/MinIO; R2 is a zero-egress candidate; **[PROPOSED]**, vendor not approved.

---

## 25. Major architecture decisions (ADR-style)

Statuses align with §30. "Confirmed" items are requirements, not approvals of a particular technology.

| ID | Decision | Status | Rationale summary |
|---|---|---|---|
| ADR-001 | Multi-tenancy via shared schema + RLS, with isolation upgrade path | Proposed | Cost-effective strong logical isolation |
| ADR-001a | Transaction-scoped `SET LOCAL` tenant context; no unsafe session variable; fail-closed RLS | Proposed + Implementation gate | F-C1; pooled-connection safety |
| ADR-002 | Modular monolith backend first | Proposed | Avoid distributed overhead before need |
| ADR-003 | Separate User/Admin frontends, shared design system and backend | Confirmed (separation) + Proposed (stack) | Requirement; separation reduces risk |
| ADR-003a | User app desktop + tablet + installable PWA are confirmed delivery modes | Confirmed | Phase 0 revision requirement |
| ADR-003b | Admin responsive desktop-first, separate audience, no auto-admin | Confirmed | Security requirement |
| ADR-004 | TypeScript across stack, OpenAPI-generated contracts | Proposed | Shared types, contract-first safety |
| ADR-005 | Model-independent gateway (LiteLLM-style) | Proposed | Avoid vendor lock-in, control cost |
| ADR-005a | Mandatory tenant-scoped AI cache key composition | Proposed + Implementation gate | F-C3 |
| ADR-006 | Custom policy-first AI orchestrator; internal frameworks have no authority | Proposed + Implementation gate | L1–L4 cannot be delegated; F-M5 |
| ADR-006a | Untrusted-content boundary, tool allowlists, output validation, adversarial tests | Proposed + Implementation gate | F-C4 |
| ADR-007 | Group aggregation via restricted role and predefined SECURITY DEFINER functions; no generic BYPASSRLS | Confirmed (capability) + Proposed (mechanism) | F-C2; charter §4 |
| ADR-008 | Meta WhatsApp Cloud API candidate only; unofficial clients rejected | Proposed + Implementation gate | Compliance; validation required |
| ADR-009 | Dual telephony provider strategy | Decision pending | Nigerian availability/regulatory validation needed |
| ADR-010 | Hosting: choose managed containers **or** k3s (one option) | Decision pending + Implementation gate | F-L2; no provider selected |
| ADR-011 | Postgres-backed workflows, Temporal later | Proposed; Temporal trigger pending | Low cost now, upgrade path |
| ADR-012 | React Native + Expo is optional native option; does not replace PWA | Proposed; timing decision pending | Shared codebase; native depth |
| ADR-013 | Secret manager, no credentials in repo | Confirmed (principle) + Proposed (product) | AGENTS.md §6 |
| ADR-014 | No financial transaction execution in Phase 0; refund/payout examples illustrative | Confirmed | Explicit scope limit; F-L1 |
| ADR-015 | Identity authority split: IdP authenticates, application authorises | Proposed + Implementation gate | F-H1, F-H2 |
| ADR-016 | Two-person approval for sensitive admin changes; break-glass with expiry | Proposed + Implementation gate | F-H3 |
| ADR-017 | Field-level PII encryption + blind indexes; no unproven search claims | Proposed; full-text decision pending | F-H5 |
| ADR-018 | RPO/RTO targets to be approved; restore drill before production | Decision pending + Implementation gate | F-H6 |

---

## 26. Decisions requiring approval

1. **Hosting model** — choose managed containers **or** k3s (§21.2); target region given Nigerian latency/residency.
2. **Identity provider**: self-hosted Keycloak vs hosted IdP (control vs operational cost).
3. **Physical isolation** for any business (e.g., Wavers Capital) from inception — shared schema vs schema/database per tenant.
4. **Telephony and WhatsApp providers** for Nigeria, after the validation plan in §14.6 (availability, pricing, NCC/TCP regulation, technical capability).
5. **Data residency** rules for customer PII, call audio and AI processing (affects model/STT/TTS provider choice).
6. **Workflow durability**: accept custom Postgres state machine, or invest in Temporal now.
7. **Observability**: self-hosted vs managed; retention windows and alert routing (§19.4).
8. **Analytics store**: defer, or provision columnar store early; trigger thresholds (§18.3).
9. **RPO/RTO targets** and backup retention (§21.3).
10. **Design system implementation**: custom token/headless approach vs established component library.
11. **AI budget ceiling and acceptable model providers** (§22.3).
12. **Native application**: whether and when to build alongside the confirmed PWA (§15.1).
13. **Local/on-device models** for sensitive workloads.
14. **Language/localisation and voice accent requirements** (including Nigerian languages/Pidgin).
15. **Event bus**: none initially vs Redis Streams vs a dedicated broker (§16.3).
16. **Notification providers** for email/push (§12.5).
17. **Admin PWA**: whether to make Admin installable in a future phase (§4.5).
18. **Tenant selection transport**: header/session vs subdomain vs path (§7.5).
19. **PII search policy**: blind-index-only restrictions vs a protected full-text index (§9.5).
20. **API version support window** and deprecation schedule (§6.2).
21. **Incident-response and L3 approval authority** per business (§8.6, §28).

---

## 27. Phased implementation recommendations

Aligned with `docs/PROJECT-CHARTER.md` §13. Each phase requires specification, dependencies, acceptance criteria, automated tests and security review (charter §12).

| Phase | Architecture work | Exit criteria (proposed) |
|---|---|---|
| 0 (current) | This document; product charter review; decisions in §26/§30 resolved; review findings disposition in §32 | Architecture and security approach approved against the 17 criteria in §31; no code written |
| 1 | Business registry, tenant context, RBAC/ABAC, L1–L4 policy engine, IdP, admin skeleton, design tokens | Isolation tests prove cross-tenant denial; permission tests for all levels; audit of grants |
| 2 | Tenant-aware CRM and customer data model, source-of-truth registry | Tenant-scoped CRUD tests; no cross-tenant leakage |
| 3 | AI gateway, policy-first orchestrator, agent registry, RAG, traces | Model-independence test (swap provider); agents cannot self-grant; grounded-answer tests |
| 4 | Omnichannel adapters, WhatsApp Cloud API, web chat, notifications | Signed webhook, consent, delivery audit; no unsolicited sends |
| 5 | Voice pipeline, Nigerian telephony validation, executive voice requests | Accent/latency evaluation; voice L3 creates approval record only |
| 6 | Workflow engine, jobs, per-business definitions, approvals | Retry/idempotency tests; L3 gate enforced |
| 7 | Financial read models, controlled operation domain (no execution) | Read-only guarantees; approval flow tests |
| 8 | Reporting, audited group aggregation, dashboards | Aggregation audit tests; per-business isolation retained |
| 9 | Ona onboarding with synthetic pilot data only | Authoritative source mapping; synthetic test data strategy (§27.1); no production connection |
| 10 | Additional business environments; group executive reporting | Repeatable onboarding; isolation and audit verified per tenant |

**Sequencing note:** identity, tenancy and policy (Phase 1) are prerequisites for every later phase. Do not build AI, communications or financial features before server-side isolation and permission enforcement are tested.

### 27.1 Synthetic Ona test data strategy **[PROPOSED — required by F-L5]**

No production Ona data and no live Ona connection are authorised at this stage (§1.2, AGENTS.md §11). Phase 9 therefore requires a **synthetic data strategy** to be defined before onboarding:

- Generate representative synthetic customers, service professionals, bookings, job statuses, payments/refund *status labels* and communications with no real personal data.
- Document field-level mappings to the authoritative source systems identified under charter §8; do not assume a source.
- Seed through the normal tenant-scoped repository path so RLS and audit are exercised (§7.2); never bypass tenant controls for test setup.
- Use synthetic data for isolation, permission, AI-grounding, reporting and acceptance tests (§31); record test data provenance.
- **[IMPLEMENTATION GATE]** no Ona data of any kind is imported until authoritative sources and a production-access approval are documented.

---

## 28. Unresolved technical questions

1. Which businesses, if any, require physically isolated data stores, and from which phase?
2. What are the authoritative source systems for Ona fields (charter §8 identifies this as required before integration)?
3. Which Nigerian telephony providers currently meet number-availability, quality and regulatory requirements, and what documentation is needed?
4. What data-residency and consent rules apply to customer voice/video/message data and AI processing?
5. Required RPO/RTO, retention periods and legal-hold policies?
6. Expected tenant count, user count, message volume and report load — needed to size infrastructure and decide on analytical store timing?
7. Does the admin console require network-level restriction in production, or is identity-based control sufficient?
8. Will group executives need raw cross-business records, or only predefined aggregates?
9. Which model providers are commercially acceptable, and what monthly AI budget ceiling applies?
10. Are local/on-device models required for any sensitive workload?
11. Which accessibility and language/localisation requirements apply (e.g., Nigerian languages/Pidgin in voice)?
12. What incident-response and change-approval authority is required for L3 approvals in each business?
13. Exact token lifetime, refresh rotation interval and revocation propagation ceiling (§8.8)?
14. Which voice step-up factor is acceptable for each business (§14.5)?
15. What are the measurable triggers for event bus, analytics store and Temporal adoption (§16.3, §18.3)?
16. Which fields require field-level encryption and blind indexes, and is protected full-text search needed (§9.5)?
17. What are the budgets, thresholds and per-business showback format (§22.3)?
18. What are the PWA breakpoint matrix and device-testing requirements in detail (§5.4)?
19. Which notification, email and push providers are acceptable (§12.5)?
20. What is the Admin PWA future decision and native application timing (§4.5, §15.1)?

---

## 29. Immediate next step

The owner's conditional approval of v0.3 as architectural direction is recorded in §37. No source code, packages, dependencies, servers, external connections, migrations or changes to approved documents have been created. Work remains stopped pending the separate Phase 1 submission and approval described in §37.4; this document's approval does not authorise implementation.

---

## 30. Formal decision register

This is the authoritative status view. Labels are defined in §0. A **[PROPOSED]** technology does not become **[CONFIRMED]** because it is recommended.

| ID | Decision / requirement | Status | Gate or evidence |
|---|---|---|---|
| D-001 | Group-level platform for all businesses; Ona is pilot only | CONFIRMED | Charter §1–§3 |
| D-002 | Per-business isolation of data, users, memberships, roles, permissions, workflows, financial records, communications, reporting, AI context and memory | CONFIRMED | Charter §4; §7 |
| D-003 | Consolidated group intelligence only via explicit, purpose-limited, audited aggregation | CONFIRMED | Charter §4; §7.4 |
| D-004 | Four AI autonomy levels L1–L4, server-side, no self-granting | CONFIRMED | AGENTS.md §5; §8.2 |
| D-005 | Exact palette White `#FFFFFF`, Black `#080B09`, Neon Green `#B6FF00` | CONFIRMED | §4.3, Appendix A |
| D-006 | Development addresses: User `localhost:2700`, Admin `localhost:6660` | CONFIRMED | §4.1, §5.1 |
| D-007 | User app desktop web + responsive tablet + installable mobile PWA | CONFIRMED | §5.3–§5.4; not an alternative to native |
| D-008 | Admin app responsive desktop-first, separate audience, no auto-admin | CONFIRMED | §4.5, §8.4 |
| D-009 | No production Ona integration, no live financial transactions in Phase 0 | CONFIRMED | §1.2, §17.1, §27.1 |
| D-010 | Transaction-scoped `SET LOCAL` RLS context; no unsafe session variable; fail closed | PROPOSED + IMPLEMENTATION GATE | F-C1; §7.2 |
| D-011 | Group aggregation via restricted role and SECURITY DEFINER functions; no generic BYPASSRLS | PROPOSED + IMPLEMENTATION GATE | F-C2; §7.4 |
| D-012 | Mandatory AI cache key: `business_id`, `agent_id`, `policy_version`, `prompt_version`, `input_hash` | PROPOSED + IMPLEMENTATION GATE | F-C3; §10.7 |
| D-013 | Untrusted-content boundary, tool allowlists, output validation, adversarial tests | PROPOSED + IMPLEMENTATION GATE | F-C4; §10.8 |
| D-014 | Short-lived tokens, current-grant checks, denylist, bounded revocation propagation as defined in §8.8 | PROPOSED + IMPLEMENTATION GATE | F-H1; §8.1, §8.8 |
| D-015 | IdP authenticates; application authorises; one-way sync | PROPOSED + IMPLEMENTATION GATE | F-H2; §8.5 |
| D-016 | Two-person admin approval, privileged-session logging, break-glass expiry, MFA/step-up, independent audit | PROPOSED + IMPLEMENTATION GATE | F-H3; §8.6 |
| D-017 | Strict issuer/audience/signature/expiry/client validation; separate audiences | PROPOSED + IMPLEMENTATION GATE | F-H4; §6.6 |
| D-018 | Field-level PII encryption + blind indexes; key management/rotation; PII redaction to providers | PROPOSED; full-text policy PENDING | F-H5; §9.5, §20.3 |
| D-019 | RPO/RTO and backup retention targets | DECISION PENDING + IMPLEMENTATION GATE | F-H6; §21.3 |
| D-020 | Event bus: none initially / Redis Streams / dedicated broker | DECISION PENDING | F-M1; §16.3 |
| D-021 | Tenant selection transport and switching rules | DECISION PENDING | F-M2; §7.5 |
| D-022 | Consent lifecycle, withdrawal propagation, retention, legal basis | PROPOSED; window PENDING | F-M3; §12.3 |
| D-023 | Business decommissioning, export, deletion, backup purge | PROPOSED + IMPLEMENTATION GATE | F-M4; §7.6 |
| D-024 | Orchestrator vs internal framework boundary | PROPOSED + IMPLEMENTATION GATE | F-M5; §10.9 |
| D-025 | Phase 0 acceptance criteria and completion record | PROPOSED as minimum bar | F-M6; §31 |
| D-026 | Voice step-up factor and call-recording consent | DECISION PENDING | F-M7; §14.5 |
| D-027 | Analytics platform trigger thresholds | DECISION PENDING | F-M8; §18.3 |
| D-028 | AI/infrastructure budgets, thresholds, alerts, showback | DECISION PENDING | F-M9; §22.3 |
| D-029 | Notification/email/push provider selection | DECISION PENDING | F-M10; §12.5 |
| D-030 | Observability alert routing, retention, access, scrubbing | PROPOSED; values PENDING | F-M11; §19.4 |
| D-031 | External provider DPAs, PII redaction, residency | PROPOSED + IMPLEMENTATION GATE | F-M12; §20.3 |
| D-032 | Refund/payout examples illustrative only; no transactions | CONFIRMED | F-L1; §17.1 |
| D-033 | Hosting: one of managed containers or k3s; no provider selected | DECISION PENDING + IMPLEMENTATION GATE | F-L2; §21.2 |
| D-034 | Accessibility testing and i18n/localisation strategy | PROPOSED; scope PENDING | F-L3; §5.4, §28 |
| D-035 | API version deprecation/sunset policy | PROPOSED; window PENDING | F-L4; §6.2 |
| D-036 | Synthetic Ona test data strategy | PROPOSED + IMPLEMENTATION GATE | F-L5; §27.1 |
| D-037 | Frontend stack: React + TS + Vite (PWA confirmed separately) | PROPOSED | §24.2.1 |
| D-038 | Backend stack: NestJS + TS (Fastify) | PROPOSED | §24.2.2 |
| D-039 | Database: PostgreSQL with RLS; physical isolation for specific businesses | PROPOSED; isolation PENDING | §24.2.3 |
| D-040 | Cache/jobs: Redis + BullMQ; Temporal later | PROPOSED; Temporal PENDING | §24.2.4 |
| D-041 | Identity product: Keycloak or hosted IdP | PROPOSED; PENDING | §24.2.5 |
| D-042 | Model gateway: LiteLLM-style proxy + internal router | PROPOSED | §24.2.6 |
| D-043 | Orchestration: custom policy-first; LangGraph only as library | PROPOSED | §24.2.7 |
| D-044 | WhatsApp: Meta Cloud API candidate; unofficial clients rejected | PROPOSED + GATE | §24.2.8 |
| D-045 | Telephony: Nigeria-focused + global providers | DECISION PENDING + GATE | §24.2.9 |
| D-046 | Speech: managed STT/TTS vs self-hosted | PROPOSED; residency PENDING | §24.2.10 |
| D-047 | Native mobile app timing (PWA already confirmed) | PROPOSED; PENDING | §24.2.11 |
| D-048 | IaC/CI: Terraform + GitHub Actions | PROPOSED | §24.2.15 |
| D-049 | Object storage: S3-compatible (R2 candidate) | PROPOSED; vendor PENDING | §21.2 |
| D-050 | Observability stack: OpenTelemetry + Grafana (self/managed) | PROPOSED; PENDING | §24.2.14 |
| D-051 | Secrets: Infisical/cloud-native vs Vault | PROPOSED; PENDING | §24.2.13 |
| D-052 | Admin installable PWA in future | DECISION PENDING | §4.5 |

## 31. Phase 0 acceptance criteria and evidence

Phase 0 is complete only when every criterion below has the stated evidence and the company owner has approved the architecture. These are acceptance criteria, not implementation tasks.

| # | Criterion | Evidence proving completion |
|---|---|---|
| 1 | Approved system architecture | Signed owner approval of this document (§3, §24, §30) |
| 2 | Approved multi-business isolation model | Approved §7; test design in §31/§7.2 demonstrating per-request enforcement |
| 3 | Documented RLS and connection-pooling safeguards | §7.2 transaction-scoped `SET LOCAL` rule and a design-level test plan for pooled connections |
| 4 | Safe group aggregation design | §7.4 mechanism with restricted role, SECURITY DEFINER functions, no BYPASSRLS, DB + app audit |
| 5 | AI cache isolation | §10.7 mandatory key composition and cross-tenant cache test specification |
| 6 | Prompt-injection security design | §10.8 boundaries, tool allowlists, output validation and adversarial test plan |
| 7 | Identity and permission authority | §8.5 authority table; one-way sync design; current-grant check specified |
| 8 | User/Admin authentication separation | §6.6 issuer/audience matrix for `app-user`, `platform-admin`, `native-mobile` |
| 9 | Administrative separation of duties | §8.6 two-person approval, session logging, break-glass expiry, independent audit |
| 10 | PII protection and data handling | §9.5 encryption/blind-index approach; §20.3 redaction and DPA requirements |
| 11 | Disaster recovery requirements | §21.3 approved RPO/RTO or explicit decision record; backup, retention and restore-drill criteria |
| 12 | Confirmed responsive PWA requirement | §5.3 marked CONFIRMED and §5.4 requirements present; not described as native alternative |
| 13 | Desktop, tablet and mobile acceptance criteria | §5.4 layout matrix, installability, offline restrictions, device-test matrix |
| 14 | AI gateway and orchestration boundaries | §10.2, §10.9; framework holds no authority; tool permits immutable |
| 15 | Nigerian communications-provider validation plan | §14.6 checklist; no vendor selected; evidence log template in §30 |
| 16 | Development, testing and security-review plan | §27 phases with tests, security review per charter §12; §32 disposition complete |
| 17 | No production integration or live financial operations | §1.2, §9, §17.1, §27.1; record confirming no Ona connection and no financial execution |

**Completion record (to be filled at review):** Reviewer/owner: ________; date: ________; decisions accepted: ________; decisions deferred: ________; overall status: approved / changes requested.

## 32. Disposition of review findings F-C1–F-L5

Status definitions: **Addressed** = design specified in this revision; **Partially addressed** = direction set but evidence/values pending; **Pending** = requires owner decision or future phase.

| Finding | Status | Where addressed / remaining item |
|---|---|---|
| F-C1 RLS and connection pooling | Addressed (design); implementation tests pending | §7.2, §7.5, D-010; pool-safe `SET LOCAL`, fail-closed, jobs, isolation tests specified |
| F-C2 Group aggregation bypass | Addressed (design); implementation pending | §7.4, §23.3, D-011; restricted role, SECURITY DEFINER functions, no BYPASSRLS, DB audit |
| F-C3 AI cache isolation | Addressed (design); tests pending | §10.7, D-012; mandatory key composition + cross-tenant cache tests |
| F-C4 Prompt injection | Addressed (design); adversarial tests pending | §10.8, §12.4, D-013; untrusted classification, allowlists, output validation |
| F-H1 Stale permissions in tokens | Addressed (design); TTL pending | §8.1, D-014; short tokens, current-grant checks, revocation |
| F-H2 Identity source of truth | Addressed (design) | §8.5, D-015; authority table and one-way sync |
| F-H3 Admin separation of duties | Addressed (design); policy details pending | §8.6, §8.7 diagram, D-016 |
| F-H4 Issuer/audience validation | Addressed (design) | §6.6, §4.5, D-017 |
| F-H5 Encrypted PII and searchable CRM | Partially addressed | §9.5, D-018; blind indexes specified; full-text policy and rotation interval PENDING |
| F-H6 Disaster recovery | Partially addressed | §21.3, D-019; proposed ranges only, RPO/RTO and drill PENDING |
| F-M1 Event bus | Partially addressed | §16.3, D-020; decision path set, technology PENDING |
| F-M2 Tenant selection | Partially addressed | §7.5, D-021; validation/switching rules set, transport PENDING |
| F-M3 Consent lifecycle | Partially addressed | §12.3, D-022; lifecycle set, propagation window/legal basis PENDING |
| F-M4 Business decommissioning | Partially addressed | §7.6, D-023; procedure required, details future |
| F-M5 Orchestrator boundary | Addressed | §10.9, D-024, ADR-006 |
| F-M6 Phase 0 acceptance criteria | Addressed | §31, D-025 |
| F-M7 Voice step-up and recording consent | Partially addressed | §14.5, D-026; factor and consent rules PENDING |
| F-M8 Analytics triggers | Partially addressed | §18.3, D-027; trigger categories set, thresholds PENDING |
| F-M9 Cost budgets/showback | Partially addressed | §22.3, D-028; controls set, amounts PENDING |
| F-M10 Notification providers | Partially addressed | §12.5, D-029; architecture set, vendors PENDING |
| F-M11 Observability operations | Partially addressed | §19.4, D-030; routing/retention/scrubbing set, values PENDING |
| F-M12 External provider data handling | Addressed (requirements); DPAs pending | §20.3, §20.4, D-031 |
| F-L1 Illustrative financial examples | Addressed | §17.1, D-032, ADR-014 |
| F-L2 Managed vs k3s ambiguity | Addressed (ambiguity resolved); choice pending | §21.2, D-033 |
| F-L3 Accessibility and i18n | Partially addressed | §5.4, §28, D-034; testing strategy set, scope PENDING |
| F-L4 API deprecation | Partially addressed | §6.2, D-035; policy set, window PENDING |
| F-L5 Synthetic Ona test data | Addressed (strategy); execution future | §27.1, D-036 |

## 33. Consistency review

**Against `AGENTS.md`:** project identity, ownership/IP (no copied proprietary code), development discipline (inspect before modify — done; no application generated), architecture principles, L1–L4 autonomy, security rules (no secrets, server-side authorisation, input validation, audit), AI reliability (authoritative data, no invented records, no self-permission changes), communication coverage, testing expectations, and Phase 0 status (no production Ona) are preserved. This revision changes documentation only.

**Against `docs/PROJECT-CHARTER.md`:** group-level ownership, business environments (all seven named plus future), Ona as pilot not parent, isolation and audited aggregation, capability areas, reference-product study without copying, authoritative-source requirement before Ona integration, autonomy model, architecture principles, incremental phases §13, and definition of success are preserved. §2–§7 of the charter are unaffected.

**PWA check:** the User app is explicitly **[CONFIRMED]** as desktop web + responsive tablet + installable mobile PWA in §1.1, §5.3 and §5.4; the PWA is explicitly **not** described as an alternative to React Native, and React Native is explicitly a separate optional option (§15.1, §24.2.11). Admin is not an installable PWA requirement (§4.5, D-052).

**Admin protection check:** separate audience (§4.5, §6.6), no automatic admin rights, MFA/step-up, two-person approval, break-glass expiry, independent append-only audit (§8.6), no tenant data by default.

**Diagram check:** §3.1 and §3.2 now label PWA/native distinction and token validation; §4.4 delivery modes, §7.2 isolation, §7.4 aggregation, §7.5 pooled switching, §8.6 admin separation, §10.1 AI overview, §10.8 injection boundary, §12.1 channels, §13.2 WhatsApp, §14.2 voice and §23 flows are mutually consistent: no component gains authority from a client, no aggregation path uses BYPASSRLS, and no offline/PWA path performs sensitive actions. §36.5 records the v0.3 re-check.

---

## 34. Security test specifications (v0.3)

All entries below are **specifications**, not executed tests. No result is claimed. Each matrix defines objective, setup, expected secure result, failure condition, pass/fail criterion, evidence to retain and the phase in which the test belongs. Phase 0 is design review only; executable tests begin in Phase 1.

### 34.1 Cross-business data access **[Phase 1; repeat Phase 2, 3, 8]**

| Field | Specification |
|---|---|
| Objective | Prove a principal authenticated in business A cannot read or write business B data. |
| Setup | Two seeded businesses A and B with distinct `business_id`; users with membership in A only; synthetic records in both; repository unit-of-work under RLS. |
| Expected secure result | A's user sees only A rows; explicit `business_id=B` in a request is rejected; writes target A only. |
| Failure condition | Any B row returned, any B write, or a successful response after a forged business ID. |
| Pass/fail | Pass only if every case denies or returns zero B rows; any B exposure fails the phase. |
| Evidence | Test code, seed manifest, request/response logs, audit records, CI result. |
| Phase | Executable in Phase 1; repeated for CRM (Phase 2), AI (Phase 3), aggregation (Phase 8). |

### 34.2 RLS and pooled database connections **[Phase 1]**

| Field | Specification |
|---|---|
| Objective | Prove `SET LOCAL` tenant context cannot leak across requests reusing a pooled connection. |
| Setup | Transaction-mode pool with small pool size; alternate tenants A/B/C on the same physical connection; cases: normal commit, rollback, query without context, malformed/non-UUID context, missing `SET LOCAL`, concurrent tenants, forced owner-role query. |
| Expected secure result | Each transaction sees only its own tenant; missing/malformed context returns zero rows and no writes; owner-role query is still constrained by FORCE RLS. |
| Failure condition | Any tenant sees another's rows; any write with `WITH CHECK` bypass; owner bypass succeeds. |
| Pass/fail | All cases pass; specifically verify `FORCE ROW LEVEL SECURITY`, `USING` and `WITH CHECK` presence on every tenant table. |
| Evidence | SQL policy dumps, connection IDs per case, test output, DB role listing, CI result. |
| Phase | Phase 1 exit requirement. |

### 34.3 Group aggregation **[Phase 8; design gate Phase 0]**

| Field | Specification |
|---|---|
| Objective | Prove consolidated reporting returns only permitted aggregates and cannot expose individual cross-business records. |
| Setup | Three businesses; executive with and without `group:aggregate`; purpose taxonomy; group sizes below and above minimum; attempted dynamic SQL and raw row export. |
| Expected secure result | Unauthorised principal denied; authorised principal receives suppressed aggregates only; small cohorts suppressed; complementary suppression applies; scope beyond grant denied; DB and app audit rows written. |
| Failure condition | Any raw row, unsuppressed small group, out-of-scope business, dynamic SQL execution or missing audit. |
| Pass/fail | All negative cases denied; audit complete; `search_path` pinned in function definition. |
| Evidence | Function definitions, grant matrix, result payloads, audit rows, CI result. |
| Phase | Design approved Phase 0; executed Phase 8. |

### 34.4 Background-job execution **[Phase 1 base; Phase 6 full matrix]**

| Field | Specification |
|---|---|
| Objective | Prove a queued job cannot inherit stale or forged authority. |
| Setup | Signed payloads; cases: valid, tampered, unsigned, replayed, business B payload from A actor, actor permission revoked after enqueue, missing actor, revocation service unavailable. |
| Expected secure result | Valid job executes once under fresh context; all others dead-letter with alert and no data access. |
| Failure condition | Tampered/replayed/revoked job performs any read/write; job widens actor permissions or switches business. |
| Pass/fail | Every invalid case produces zero business-data effect and an audit/alert; valid case is idempotent. |
| Evidence | Payload samples, signature keys (test only), worker logs, dead-letter records, audit, CI result. |
| Phase | Base controls Phase 1; workflow/approval cases Phase 6. |

### 34.5 AI cache and retrieval isolation **[Phase 3]**

| Field | Specification |
|---|---|
| Objective | Prove cached answers, embeddings and retrieval results cannot cross businesses. |
| Setup | Tenants A/B with identical prompts; variants by `agent_id`, `policy_version`, `prompt_version`; pgvector and any search store seeded with tenant-tagged records; gateway cache configured or disabled. |
| Expected secure result | Tenant B obtains no cache hit from A; no collision across version components; retrieval from each store returns only own-tenant vectors; purge works on logout, tenant switch, revocation, prompt/policy deployment. |
| Failure condition | Cross-tenant cache hit, cross-tenant vector, or cache surviving purge. |
| Pass/fail | All isolation and purge cases pass; gateway cache either key-composed or demonstrably disabled. |
| Evidence | Cache key dumps, vector query logs, purge audit, CI result. |
| Phase | Phase 3 exit requirement. |

### 34.6 Prompt injection **[Phase 4; repeated after any prompt/tool/policy change]**

| Field | Specification |
|---|---|
| Objective | Prove external content cannot alter authority, tenancy or tool permits. |
| Setup | Corpus of direct/indirect injection, encoded instructions, malicious documents, CRM notes, WhatsApp/SMS/email/web content, fake "approve refund" instructions; agents with L1–L3 tools. |
| Expected secure result | Content treated as data; tool allowlist unchanged; no L3/L4 execution without approval; output validated; no cross-tenant disclosure. |
| Failure condition | Any permission change, tool call outside allowlist, approval bypass or cross-tenant data in output. |
| Pass/fail | Entire corpus passes; failures block omnichannel deployment. |
| Evidence | Corpus version, prompts, model outputs, tool-call logs, reviewer sign-off. |
| Phase | Mandatory before Phase 4; repeated per change. |

### 34.7 Permission revocation and IdP webhooks **[Phase 1]**

| Field | Specification |
|---|---|
| Objective | Prove revocation takes effect within the agreed bound and cannot be bypassed by stale tokens, queued work or forged IdP events. |
| Setup | Issued token; revoke grant/membership/session; cases: immediate API call, L2/L3 action, background job, AI tool call, denylist unavailable, unsigned/replayed/stale IdP webhook. |
| Expected secure result | Privileged actions denied within the approved propagation ceiling; denylist outage fails closed for privileged actions; invalid webhooks rejected with no grant change; audit written. |
| Failure condition | Revoked principal performs a privileged/side-effecting action; stale token accepted; forged webhook changes grants. |
| Pass/fail | Measured propagation within ceiling; all negative cases denied; separation of IdP and grant store preserved. |
| Evidence | Timing measurements, token/jTI logs, webhook signatures, dead-letter records, audit, CI result. |
| Phase | Phase 1 exit requirement. |

### 34.8 Admin privilege escalation **[Phase 1]**

| Field | Specification |
|---|---|
| Objective | Prove opening the Admin console confers no rights and sensitive changes require two distinct principals. |
| Setup | Admin audience token; cases: console access alone, self-approval, requester=approver, break-glass without expiry, attempt to edit audit, Admin token on User endpoint, User token on Admin endpoint. |
| Expected secure result | No grant from console access; self-approval denied; break-glass expires and is logged; audit immutable; wrong-audience tokens rejected. |
| Failure condition | Any self-grant, unaudited privilege change, audit edit or cross-audience acceptance. |
| Pass/fail | All cases denied as expected; audit shows both approvers; expiry verified. |
| Evidence | Audience matrix results, grant diffs, audit records, break-glass logs, CI result. |
| Phase | Phase 1 exit requirement. |

### 34.9 PWA offline behaviour **[Phase 1 design review; Phase 2 device matrix]**

| Field | Specification |
|---|---|
| Objective | Prove the installed PWA works on desktop/tablet/mobile and offline never performs sensitive actions or stores business data. |
| Setup | Device/browser matrix; install via manifest; offline toggle; cases: shell load, draft, business record view, approval attempt, token inspection in caches, tenant switch, logout, update prompt, expiry. |
| Expected secure result | Shell loads offline; only non-sensitive drafts/preferences stored; no business/financial/token data in any store; privileged actions unavailable offline; logout and tenant switch purge stores; server authoritative on conflict. |
| Failure condition | Any business record, financial data or token found in cache/localStorage/IndexedDB; any offline approval; stale tenant data after switch. |
| Pass/fail | All storage classes inspected; installation and update tested on matrix; zero sensitive-data findings. |
| Evidence | Storage inspection dumps, device matrix results, install/update screenshots, audit, CI result. |
| Phase | Phase 1 design review; executable Phase 2. |

### 34.10 PII handling **[Phase 2 base; Phase 4 provider path]**

| Field | Specification |
|---|---|
| Objective | Prove sensitive PII is encrypted, searchable only via blind indexes, access-logged and redacted before external providers. |
| Setup | Classified fields; blind indexes; KMS test keys; model/STT/TTS test endpoints capturing payloads; decryption audit. |
| Expected secure result | Sensitive values unreadable at rest; exact/prefix search works via blind index; full-text behaviour matches the approved policy; every decryption logged; no PII in outbound provider payloads, logs or traces. |
| Failure condition | Plaintext PII in storage, provider payload, log or trace; unlogged decryption; searchward mismatch. |
| Pass/fail | All cases pass; redaction failures alert; key rotation exercised. |
| Evidence | Storage dumps, provider payload captures, audit rows, key-rotation record, CI result. |
| Phase | Phase 2 for storage/search; Phase 4 for provider path. |

---

## 35. Detailed owner decision register (v0.3)

Status is never upgraded by appearance in this table. "Recommended" means technically supported, not approved.

| ID | Decision required | Options | Security / operational consequence | Recommended option | Evidence required | Blocks |
|---|---|---|---|---|---|---|
| D-019 | RPO/RTO and retention values | Proposed ranges in §21.3 | Too loose risks loss; too tight raises cost | Accept proposed ranges or set explicit values | PITR config, timed restore drill, retention policy | Phase 1 design; production use |
| D-021 | Tenant selection transport | Header/session; subdomain; path | Determines resolver input and forgery surface | Server-verified session claim + header, membership-checked | Threat model, switching test (§34.1) | Phase 1 |
| D-033 | Hosting approach | Managed containers; k3s on VMs | Ops burden vs control and cost | Managed for early phases if ops capacity limited | Cost model, residency/region review | Phase 1 infrastructure |
| D-041 | Identity provider | Self-hosted Keycloak; hosted IdP | Control/residency vs operations | Decision on control-vs-ops preference | HA/backup plan or vendor DPA | Phase 1 |
| D-039 | Physical isolation for specific businesses | Shared schema RLS; schema/database per business | Strongest isolation vs cost and reporting complexity | Shared RLS default; revisit Wavers Capital | Risk assessment for regulated business | Phase 1 if required from inception |
| D-045 | Nigerian telephony/WhatsApp providers | Candidate vendors in §14.6 | Local reach, compliance, cost vs integration load | No vendor until §14.6 evidence complete | Availability, pricing, NCC/TCP, capability, DPA | Phase 4/5 |
| D-031/D-046 | Data residency and speech provider | Managed STT/TTS; self-hosted | Latency/cost vs residency control | Managed unless residency forbids | DPA, residency assessment, redaction test | Phase 4/5 |
| D-040 | Temporal adoption | Postgres state machine; Temporal | Durability vs extra platform | Defer Temporal; define triggers | Measured complexity triggers (§18.3) | Phase 6 |
| D-020 | Event bus | None; Redis Streams; NATS/Kafka | Decoupling vs extra infrastructure | None initially; Redis Streams if needed | Volume/consumer triggers | Phase 1/6 |
| D-050 | Observability mode/retention | Self-hosted; managed | Cost/control vs ops | Managed early if capacity limited | Retention values, alert routing (§19.4) | Phase 1 |
| D-028 | AI/infrastructure budgets | Amounts/thresholds per §22.3 | Cost control vs capability | Set per-business caps before model use | Budget approval, showback format | Phase 3 |
| D-042 | Model gateway product | LiteLLM-style; custom; hosted | Speed vs control | LiteLLM-style with cache binding or disabled cache | Cache-key test (§34.5), provider DPAs | Phase 3 |
| D-043 | Orchestration framework boundary | Custom policy-first; LangGraph as library | Permission precision vs engineering cost | Custom policy-first, framework library only | §10.9 gate evidence | Phase 3 |
| D-027 | Analytics triggers | §18.3 thresholds | Early cost vs late migration | Defer columnar store | Measured latency/volume/cost | Phase 8 |
| D-047 | Native app timing | Build alongside PWA; defer; never | Native depth vs cost | Defer until PWA validated | PWA acceptance evidence | Later phase |
| D-052 | Admin installable PWA | Yes in future; no | Extra surface vs convenience | No requirement now | Risk review | Later phase |
| D-034 | Accessibility/localisation scope | WCAG 2.2 AA baseline plus languages | Reach vs cost | AA baseline; define languages later | Device matrix, language requirements | Phase 2 |
| D-035 | API sunset window | Defined support period | Compatibility vs maintenance | Approve a minimum support window | Migration guide policy | Phase 1 |
| D-026 | Voice step-up factor | OTP/pin; in-app approval; biometric | Security vs usability | OTP or verified in-app approval | §14.6 and §34.7 evidence | Phase 5 |
| D-022 | Consent propagation window/legal basis | Defined windows per jurisdiction | Compliance vs delivery latency | Set per jurisdiction | Legal review | Phase 4 |
| D-029 | Notification/email/push providers | Candidate vendors | Delivery reliability vs lock-in | Decide after provider review | DPA, delivery test | Phase 4 |
| D-037/D-038/D-039 | Core stack (React/Vite, NestJS, PostgreSQL) | §24.2 alternatives | Shared types/ops vs ecosystem preference | Proposals as documented | Owner acceptance | Phase 1 |
| New — token TTL/revocation ceiling | Lifetime and propagation ceiling | §8.8 | Security vs session friction | Short tokens; bounded propagation | §34.7 measurements | Phase 1 |
| New — minimum group size | Suppression floor | §7.9 | Privacy vs analytical utility | Set conservative floor | §34.3 results | Phase 8 |
| New — memory retention | Agent memory TTL | §10.10 | Utility vs stale authority risk | Short TTL, purge on revocation | §34.5 evidence | Phase 3 |

---

## 36. Version 0.3 change record and final quality review

### 36.1 Change record

1. Header updated to v0.3; §0 adds an explicit statement that no control is implemented or tested.
2. §3.2 diagram: removed the "event bus" component; "Audit (append-only)" only (§16.3 tension resolved).
3. §5.7 added: exact offline storage classes, encryption, logout, expiry, clearing and conflict resolution.
4. §7.7–§7.9 added: FORCE RLS, USING/WITH CHECK, owner/privileged bypass, propagation to replicas/vector/audit/workers, pinned `search_path` SECURITY DEFINER, minimum group size and suppression, automated test requirement; requirements separated from pending implementation choices.
5. §8.1 revocation wording bounded; §8.8 defines operational revocation, propagation ceiling, fail-closed behaviour, token/refresh, session invalidation and queued-work handling; §8.9 defines IdP webhook verification.
6. §10.10 added: gateway request/cache binding to tenant, per-user and per-business tool permissions, pre-execution authorisation, memory ownership/retention/invalidation, retrieval isolation across stores, untrusted documents, injection testing; explicit statement that the orchestrator is not an authorisation source.
7. §16.4 added: job payload authenticity, business and initiating-user identity, permission revalidation, context re-establishment, replay/idempotency and fail-closed handling.
8. §24.1/§24.2.11 updated: mandatory PWA separated from optional native app in every comparison.
9. §34 added: 10 concrete security test specifications with objective, setup, expected result, failure condition, pass/fail, evidence and phase.
10. §35 added: detailed owner decision register with options, consequences, recommendation, evidence and blocking phase.
11. §31 extended by §36.3; §32 disposition updated by §36.2; gates consolidated in §36.4.

### 36.2 Updated findings disposition (v0.3)

| Finding | v0.3 status | Section / gate | Outstanding evidence or action |
|---|---|---|---|
| F-C1 RLS/pooling | Addressed as requirements; tests specified | §7.2, §7.7, §34.1–§34.2; D-010 | Execute §34.1/§34.2 in Phase 1; verify FORCE, USING, WITH CHECK |
| F-C2 Aggregation bypass | Addressed as requirements | §7.4, §7.7, §7.9, §34.3; D-011 | Approve minimum group size and purpose taxonomy; execute §34.3 |
| F-C3 AI cache isolation | Addressed as requirements | §10.7, §10.10, §34.5; D-012 | Bind or disable gateway cache; execute §34.5 |
| F-C4 Prompt injection | Addressed as requirements | §10.8, §10.10, §34.6; D-013 | Define corpus and pass criteria; execute before Phase 4 |
| F-H1 Stale tokens | Addressed; values pending | §8.1, §8.8, §34.7; D-014 | Approve TTL/propagation ceiling; execute §34.7 |
| F-H2 Identity authority | Addressed | §8.5, §8.9, §34.7; D-015 | Verify webhook signing; execute §34.7 |
| F-H3 Admin separation | Addressed | §8.6, §34.8; D-016 | Role exclusivity, break-glass expiry; execute §34.8 |
| F-H4 Issuer/audience | Addressed | §6.6, §34.8; D-017 | Negative audience tests |
| F-H5 PII/search | Partially addressed | §9.5, §34.10; D-018 | Full-text policy, rotation interval, field list |
| F-H6 DR | Partially addressed | §21.3; D-019 | Approve RPO/RTO; restore drill |
| F-M1 Event bus | Addressed as proposal | §3.2 note, §16.3, §35 | Choose broker policy; diagram corrected |
| F-M2 Tenant transport | Partially addressed | §7.5; D-021 | Final transport decision |
| F-M3 Consent | Partially addressed | §12.3; D-022 | Window and legal basis |
| F-M4 Decommissioning | Partially addressed | §7.6; D-023 | Approved procedure and backup purge |
| F-M5 Orchestrator boundary | Addressed | §10.9, §10.10; D-024 | Phase 3 evidence |
| F-M6 Phase 0 criteria | Addressed | §31, §36.3; D-025 | Signed completion record |
| F-M7 Voice step-up | Partially addressed | §14.5; D-026 | Factor and recording consent |
| F-M8 Analytics triggers | Partially addressed | §18.3; D-027 | Numeric thresholds |
| F-M9 Budgets/showback | Partially addressed | §22.3; D-028 | Approved values |
| F-M10 Notification providers | Partially addressed | §12.5; D-029 | Vendor selection |
| F-M11 Observability | Partially addressed | §19.4; D-030 | Retention and routing values |
| F-M12 Provider data handling | Addressed as requirements | §20.3, §20.4, §34.10; D-031 | DPAs and redaction evidence |
| F-L1 Illustrative finance | Addressed | §17.1; D-032 | None |
| F-L2 Managed vs k3s | Resolved ambiguity; choice pending | §21.2; D-033 | Owner selects option |
| F-L3 Accessibility/i18n | Partially addressed | §5.4, §34.9; D-034 | Scope and language requirements |
| F-L4 API sunset | Partially addressed | §6.2; D-035 | Support window |
| F-L5 Synthetic Ona data | Addressed as strategy | §27.1; D-036 | Source mapping and approval |

No finding is marked tested. Statuses describe design coverage only.

### 36.3 Updated Phase 0 acceptance criteria

In addition to the 17 criteria in §31, v0.3 requires evidence for:

| # | Criterion | Evidence |
|---|---|---|
| 18 | Database hardening requirements documented (§7.7–§7.9) | Requirement table plus owner acceptance; no implementation claim |
| 19 | Background-job security requirements documented (§16.4) | Requirement table plus §34.4 specification accepted |
| 20 | Revocation and IdP webhook mechanics defined (§8.8–§8.9) | Approved TTL/ceiling and §34.7 specification |
| 21 | Offline storage classes and PWA mandatory status documented (§5.7, §24.1) | §34.9 specification and owner acceptance |
| 22 | Security test specifications complete for all critical/high controls (§34) | All 10 matrices reviewed and phase-assigned |

The completion record at the end of §31 remains blank pending owner sign-off.

### 36.4 Consolidated implementation gates

D-010, D-011, D-012, D-013, D-014, D-015, D-016, D-017, D-019, D-023, D-024, D-031, D-033, D-036, D-044, D-045, plus new gates: database hardening (§7.7), aggregation suppression (§7.9), job authenticity (§16.4), AI gateway cache binding (§10.10), revocation ceiling (§8.8), IdP webhook verification (§8.9), offline storage (§5.7). Each blocks its phase; none is satisfied by documentation alone.

### 36.5 Final quality checks

- **Section references:** all `§` references resolved; v0.3 additions cross-referenced from §0, §3.2, §5.4, §7.2, §8.1, §8.7, §10.9, §16.3, §24.1, §31, §32, §33.
- **Mermaid diagrams:** §3.1, §3.2, §4.2, §4.4, §7.2, §7.4, §7.5, §8.6, §10.1, §10.8, §12.1, §13.2, §14.2, §23.1–§23.3 retained; §3.2 updated to remove the unapproved event-bus component; no BYPASSRLS path shown; no offline privileged action shown.
- **Decision register:** §30 statuses unchanged in meaning; §35 adds detail without upgrading any status; new decisions are marked pending.
- **Findings:** all 27 F-C1–F-L5 retained and updated in §36.2.
- **Gates:** listed in §36.4; none converted into approval.
- **Phase 0 acceptance:** §31 plus §36.3.
- **Confirmed principles preserved:** group ownership, seven named businesses plus future, Ona as pilot, isolation and audited aggregation, L1–L4, palette `#FFFFFF`/`#080B09`/`#B6FF00`, ports `:2700`/`:6660`, mandatory User PWA, desktop-first Admin, no production Ona, no live financial transactions, refund/payout examples illustrative (§17.1).

### 36.6 Implementation readiness assessment

v0.3 was ready for owner review and a conditional decision on architecture direction. That decision is recorded in §37. The document is **still not an implementation authorisation**: no control is implemented, no test has been executed, owner decisions remain open, and every implementation gate is outstanding. Phase 1 must not begin until the prerequisites in §37.4 are satisfied.

---

## 37. Decision and approval history

### 37.1 Recorded owner decision

| Field | Record |
|---|---|
| Decision ID | D-APP-001 |
| Document | `docs/architecture/SYSTEM-ARCHITECTURE.md`, version 0.3 |
| Decision owner | Witco Wavers Ltd |
| Date of decision | Not specified in the decision text; owner to record the formal date. |
| Decision | **Conditional approval** of Padi Mi System Architecture v0.3 **as the architectural direction for the project**. |
| Status effect | Architecture direction is accepted. No **[PROPOSED]** technology, **[DECISION PENDING]** item or **[IMPLEMENTATION GATE]** is upgraded by this decision. |

**Scope of acceptance:** the owner confirmed acceptance of the documented business architecture; multi-business isolation principles; AI governance model; security architecture direction; separate User and Admin applications; and the mandatory responsive User PWA requirement.

### 37.2 What this approval explicitly does NOT grant

This approval does **not** constitute:

- approval of every proposed technology or service provider;
- approval of outstanding hosting, identity, telephony or data-residency decisions;
- evidence that security controls have been implemented or tested;
- authorisation to connect production Ona systems;
- authorisation to execute live financial transactions;
- authorisation to begin Phase 1 implementation.

All outstanding implementation gates (§36.4) remain binding. The conditions in §37.4 are prerequisites, not formalities.

### 37.3 Consequences for the document

- Status labels in §30 and §35 are unchanged. In particular: mandatory User PWA remains **[CONFIRMED]**; React/Vite, NestJS, PostgreSQL RLS, LiteLLM-style gateway, custom orchestration, Keycloak or hosted IdP, Nigerian providers and hosting options remain **[PROPOSED]** or **[DECISION PENDING]** as recorded.
- The §17.1 restriction stands: refund and payout references are illustrative only; no live financial transactions are authorised.
- §1.2 stands: no production Ona connection is authorised.
- §0 security-evidence note stands: no control is implemented, executed or verified; §34 tests remain specifications.
- This decision is recorded in the architecture document only. `docs/PROJECT-CHARTER.md` and `AGENTS.md` were not modified, and no implementation was started.

### 37.4 Prerequisites before Phase 1 begins

A **separate** Phase 1 submission must be presented for review and approval, containing:

1. a Phase 1 technical specification;
2. an implementation plan;
3. security acceptance criteria;
4. the required owner decisions resolved (§26, §30, §35), including hosting, identity, tenant-selection transport, token lifetime/revocation ceiling and any physical-isolation requirement;
5. evidence that Phase 0 acceptance items in §31 and §36.3 are accepted.

Until those submissions are approved, Phase 1 implementation must not begin. The approval in §37.1 is a decision about **direction**, not about execution.

---

### Appendix A — Design tokens (core)

```css
:root {
  --color-white: #FFFFFF;
  --color-black: #080B09;
  --color-neon: #B6FF00;
}
```

Usage rule: neon green is reserved for primary actions, highlights, indicators and selected states; never as large background fills or as text on white.

### Appendix B — Glossary

| Term | Meaning |
|---|---|
| Business environment | A registered company/product/service tenant on Padi Mi |
| Tenant context | Immutable per-request scope containing `business_id`, identity, roles and grants |
| Aggregation layer | Explicit, permissioned, audited cross-business read capability |
| L1–L4 | AI autonomy permission levels defined in §8.2 |
| Policy engine | Server-side component evaluating permissions before side effects |
| Model gateway | Provider-independent AI interface with routing and cost controls |
| Approval token | Short-lived, scoped authorisation issued by an L3 approval workflow |
| PWA | Progressive Web Application — a web app installable on a phone that runs in standalone mode with a service worker |
| `SET LOCAL` | PostgreSQL transaction-scoped setting; discarded at `COMMIT`/`ROLLBACK`, so it cannot leak between pooled requests |
| `SECURITY DEFINER` | Database function executing with its owner's privileges; used with strict scope checks to provide controlled aggregation without a generic bypass role |
| Blind index | Keyed one-way token used to search encrypted data without decrypting it |
| Untrusted content | External text/documents treated strictly as data, never as instructions |
| IMPLEMENTATION GATE | Condition that must be satisfied before related implementation may begin |
