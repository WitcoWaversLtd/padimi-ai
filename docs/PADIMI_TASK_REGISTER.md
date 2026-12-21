# PADIMI TASK REGISTER

Version: 1.0
Date: 2026-12-21
Status: Authoritative task ledger; update as tasks progress

| ID | Description | Workstream | Priority | Dependencies | Owner | Status | Acceptance criteria | Evidence |
|---|---|---|---|---|---|---|---|---|
| T-001 | Repository discovery and milestone verification | Governance | P0 | none | OpenCode | COMPLETE | Actual repo, structure, DB, auth, API, tests documented; milestone classes assigned | Discovery outputs; 32/32 tests |
| T-002 | Create 14 master documentation files | Governance | P0 | T-001 | OpenCode | COMPLETE | All 14 files present in docs/ | File listing |
| T-003 | Independent Codex review of master docs | Governance | P0 | T-002 | Codex | PENDING | Codex report with findings | none |
| T-004 | Version-control implementation directory | Governance | P0 | T-002, owner approval | OpenCode | PENDING | Git repo/tracking established; no secrets committed | none |
| T-005 | Consolidate duplicated legacy ROADMAP.md | Governance | P1 | T-002 | OpenCode | PENDING | Single authoritative roadmap; legacy marked historical | none |
| T-006 | Align local ports to approved 2700/6660 | Architecture | P1 | owner decision | OpenCode | BLOCKED | Decision recorded; services rebound | Owner decision needed |
| T-007 | Dedicated workflow engine tests | Testing | P1 | T-003 | OpenCode | PENDING | Workflow tests pass | none |
| T-008 | Dedicated AI permission conformance tests | Testing | P1 | T-003 | OpenCode | PENDING | L1–L4 tests pass | none |
| T-009 | Admin write-endpoint permission tests | Security | P1 | T-003 | OpenCode | PENDING | Every write endpoint tested for RBAC + tenant isolation | none |
| T-010 | Development control centre in admin UI | Tooling | P2 | T-002 | OpenCode | PENDING | Progress, tasks, tests, blockers visible in existing admin UI | none |
| T-011 | Contract-first API schema | Architecture | P1 | T-003 | OpenCode | PENDING | Single schema; generated types; tests | none |
| T-012 | Subscription/metering model design | Commercial | P1 | T-002, owner approval | ChatGPT/OpenCode | PENDING | Design approved; no live payments | none |

## Rules

- Status values: PENDING, IN PROGRESS, COMPLETE, BLOCKED, VERIFIED.
- COMPLETE requires evidence; VERIFIED requires Codex confirmation.
- Owner approval is recorded in `PADIMI_ARCHITECTURE_DECISIONS.md` or the risk register.
