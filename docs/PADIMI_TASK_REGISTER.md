# PADIMI TASK REGISTER

Version: 1.5
Date: 2026-12-22
Status: Authoritative task ledger; update as tasks progress

| ID | Description | Workstream | Priority | Dependencies | Owner | Lifecycle State | Review Status | Approval Required | Reserved Decision | Acceptance criteria | Evidence | Defects | Corrections | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T-001 | Repository discovery and milestone verification | Governance | P0 | none | OpenCode | VERIFIED | approved | no | no | Actual repo, structure, DB, auth, API, tests documented; milestone classes assigned | Discovery outputs; 32/32 tests | none | none | COMPLETE |
| T-002 | Create 14 master documentation files | Governance | P0 | T-001 | OpenCode | VERIFIED | approved | no | no | All 14 files present in docs/ | File listing | none | none | COMPLETE |
| T-003 | Independent Codex review of master docs | Governance | P0 | T-002 | Codex | REVIEWING | pending | no | no | Codex report with findings | Codex report | none | none | PENDING |
| T-004 | Version-control implementation directory | Governance | P0 | T-002, owner approval | OpenCode | VERIFIED | approved | no | no | Git repo/tracking established; no secrets committed | Git commit; 480 files | none | none | COMPLETE |
| T-005 | Consolidate duplicated legacy ROADMAP.md | Governance | P1 | T-002 | OpenCode | READY | pending | no | no | Single authoritative roadmap; legacy marked historical | none | none | none | READY |
| T-006 | Align local ports to approved 2700/6660 | Architecture | P1 | owner decision | OpenCode | VERIFIED | approved (Codex ACCEPT WITH MINOR DEFECTS, minor resolved) | yes | yes | Business Workspace :2700, Admin Centre :6660, shared API :4000, Bridge :8765; strictPort; auth/tenant tests | 65/65 tests; live HTTP port and auth checks; Codex reviews 22cf486c and abd6785c | H: platform-admin tenant permission short-circuit in `can()` | Fixed: tenant-scoped permissions require membership + role for all users; endpoint tests added | COMPLETE |
| T-007 | Dedicated workflow engine tests | Testing | P1 | T-003 | OpenCode | PROPOSED | pending | no | no | Workflow tests pass | none | none | none | PROPOSED |
| T-008 | Dedicated AI permission conformance tests | Testing | P1 | T-003 | OpenCode | PROPOSED | pending | no | no | L1–L4 tests pass | none | none | none | PROPOSED |
| T-009 | Admin write-endpoint permission tests | Security | P1 | T-003 | OpenCode | PROPOSED | pending | no | no | Every write endpoint tested for RBAC + tenant isolation | none | none | none | PROPOSED |
| T-010 | Development control centre in admin UI | Tooling | P2 | T-002 | OpenCode | PROPOSED | pending | no | no | Progress, tasks, tests, blockers visible in existing admin UI | none | none | none | PROPOSED |
| T-011 | Contract-first API schema | Architecture | P1 | T-003 | OpenCode | PROPOSED | pending | no | no | Single schema; generated types; tests | none | none | none | PROPOSED |
| T-012 | Subscription/metering model design | Commercial | P1 | T-002, owner approval | ChatGPT/OpenCode | PROPOSED | pending | yes | yes | Design approved; no live payments | none | none | none | PROPOSED |
| T-013 | Development organisation activation verification | Governance | P0 | T-001, T-004 | OpenCode | IMPLEMENTATION_COMPLETE | pending | no | no | Runtime permission, lifecycle, persistence and reserved-decision checks evidenced; gaps documented | Activation report; 39/39 tests | none | none | PENDING |
| T-014 | Bounded task-chain orchestration in Bridge | Tooling | P1 | T-013 | OpenCode | IMPLEMENTATION_COMPLETE | pending | no | no | Chain steps validated, auto-advanced after parent completion, no auto-resume after restart | 42/42 tests; bridge.test.mjs chain cases | none | none | PENDING |
| T-015 | Programme orchestration engine (auto dispatch, review, correction, verification, advancement) | Tooling | P1 | T-014 | OpenCode | IMPLEMENTATION_COMPLETE | pending | no | no | Engine advances dependency-ready tasks automatically; owner approval only at reserved gates | 47/47 tests; test/programme.test.mjs | none | none | PENDING |
| T-016 | T-015 audit corrections (locks, counters, recovery, verdict strictness) | Tooling | P1 | T-015 | OpenCode | IMPLEMENTATION_COMPLETE | pending | no | no | Independent audit findings corrected; owner-identity limit documented | 51/51 tests; audits in /tmp/t015-codex-audit*.md | Codex audit rounds 2-3 | Applied rounds 1-3 | PENDING |

## Rules

- Lifecycle states: PROPOSED, APPROVED, READY, ASSIGNED, IN_PROGRESS, IMPLEMENTATION_COMPLETE, QA_REVIEW, CORRECTIONS_REQUIRED, VERIFIED, CLOSED.
- BLOCKED, FAILED, CANCELLED and INTERRUPTED are also valid states.
- PROPOSED tasks wait for explicit approval before moving to APPROVED.
- APPROVED tasks move to READY when all dependencies are satisfied.
- ASSIGNED tasks are assigned to a specific agent (OpenCode or Codex).
- IN_PROGRESS tasks are currently being implemented.
- IMPLEMENTATION_COMPLETE indicates the agent has finished the implementation.
- QA_REVIEW tasks are under independent Codex review.
- CORRECTIONS_REQUIRED defects have been identified and must be addressed.
- VERIFIED tasks have been confirmed by Codex review.
- CLOSED tasks are complete and archived.
- COMPLETE requires evidence; VERIFIED requires Codex confirmation.
- Owner approval is recorded in `PADIMI_ARCHITECTURE_DECISIONS.md` or the risk register.
- `approval_required` is `yes` for reserved decisions (deployment, Git mutation, security changes, commercial/model design).
- `approval_required` is `no` for routine development operations.