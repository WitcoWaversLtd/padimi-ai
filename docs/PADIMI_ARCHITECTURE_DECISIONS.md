# PADIMI ARCHITECTURE DECISIONS

Version: 1.0
Date: 2026-12-21
Status: Decision ledger; owner approval required where marked

| ID | Decision | Reason | Alternatives considered | Consequences | Approval status |
|---|---|---|---|---|---|
| AD-001 | Witco Wavers Ltd owns all PadiMi IP; Ona is first pilot, not parent | Charter requirement; no business subordinate to another | Single-business product | Multi-tenant core required | APPROVED (charter) |
| AD-002 | Tenant isolation enforced server-side | Security invariant; UI boundaries insufficient | UI-only filtering | Extra server checks; safer | APPROVED (architecture) |
| AD-003 | Single identity with role-based privilege; no separate User/Admin identities | A person may have different roles in different organisations | Two identity classes | Role resolution on every action | APPROVED (owner instruction) |
| AD-004 | Platform Admin distinct from Business Admin | Prevent privilege escalation | Flat admin role | Explicit elevation control | APPROVED (owner instruction) |
| AD-005 | SQLite for local development persistence | Zero-service local operation; WAL durability | PostgreSQL immediately | Migration needed before scale | PROVISIONAL — owner decision pending |
| AD-006 | React + Vite SPA for current browser UI | Fast local development; real DB-backed views | Next.js / Vue | Not the approved two-app model | PROVISIONAL — conflict recorded |
| AD-007 | scrypt password hashing with per-user salts; server-side sessions | No external dependency; local auth | Plaintext (rejected), bcrypt dependency | Demo credentials must be rotated before production | APPROVED for local dev only |
| AD-008 | Bearer-token API auth with permission checks | Token-based, stateless-friendly | Header impersonation (rejected — insecure) | Tokens stored client-side; HTTPS required in production | APPROVED for local dev |
| AD-009 | MCP Bridge with approval gates and read-only agents | Owner control of agent actions | Direct agent write access (rejected) | Slower but auditable | APPROVED (existing implementation) |
| AD-010 | Contract-first API schema | Prevent field drift | Hand-written endpoints | Requires schema tooling | PROPOSED — pending |
| AD-011 | Managed relational datastore for production scale | Horizontal scaling, backups | SQLite at scale | Migration cost | PROPOSED — owner approval required |
| AD-012 | Separate User (2700) and Admin (6660) applications | Approved architecture §1.1 | Single combined SPA (current) | Port/UX change required | APPROVED in architecture — NOT yet implemented |

## Rules

- No decision is binding until approval status is APPROVED or PROVISIONAL-with-owner-consent.
- PROPOSED decisions require evidence and owner approval before adoption.
- Conflicts between current implementation and approved decisions go to the risk register.
