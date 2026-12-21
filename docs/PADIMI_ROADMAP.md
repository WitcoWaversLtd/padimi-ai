# PADIMI ROADMAP

Version: 1.0
Date: 2026-12-21
Status: Authoritative programme roadmap; supersedes duplicated milestone sections in legacy ROADMAP.md

## Phase 0 — Governance foundation (current)

| Milestone | Scope | Priority | Dependencies | Gate | Completion criteria |
|---|---|---|---|---|---|
| M0.1 | Master documentation and verified state | P0 | Repo discovery | Owner review | 14 master docs present and internally consistent |
| M0.2 | Version-control implementation directory | P0 | M0.1 | Owner approval | Implementation repo tracked; no secrets committed |
| M0.3 | Independent Codex review of verification | P0 | M0.1 | Codex report | Findings recorded and dispositioned |
| M0.4 | Align local ports with approved architecture (2700 user / 6660 admin) | P1 | M0.1 | Owner decision | Services bound to approved ports or decision recorded |

## Phase 1 — Verified foundations

| Milestone | Scope | Priority | Dependencies | Gate | Completion criteria |
|---|---|---|---|---|---|
| M1.1 | Close workflow/AI verification gaps | P1 | M0.3 | Tests | Dedicated tests pass |
| M1.2 | Harden admin write endpoints | P1 | M0.3 | Codex review | Permission + tenant tests for every write |
| M1.3 | Consolidate legacy ROADMAP.md | P1 | M0.1 | Owner review | No duplicate milestone sections |

## Phase 2 — Shared services

| Milestone | Scope | Priority | Dependencies | Gate | Completion criteria |
|---|---|---|---|---|---|
| M2.1 | Contract-first API schema | P1 | M1 | Architecture review | Single schema, generated types |
| M2.2 | Notification service | P2 | M2.1 | Design review | Channel abstraction tested |
| M2.3 | Documents and knowledge | P2 | M2.1, M1.2 | Security review | Encrypted, access-controlled, retention |

## Phase 3 — Business domains

| Milestone | Scope | Priority | Dependencies | Gate | Completion criteria |
|---|---|---|---|---|---|
| M3.1 | Customer/supplier management | P1 | M2 | Domain review | CRUD + tenant isolation tested |
| M3.2 | Projects and operations | P1 | M2, workflow | Domain review | Project lifecycle tested |
| M3.3 | HR lifecycle | P2 | M1.2 | Security review | Employee lifecycle audited |
| M3.4 | Financial ecosystem (read-only first) | P2 | M1.2 | Owner approval | No financial actions without approval |

## Phase 4 — Intelligence and AI

| Milestone | Scope | Priority | Dependencies | Gate | Completion criteria |
|---|---|---|---|---|---|
| M4.1 | AI permission conformance | P1 | M1 | Codex audit | L1–L4 tests pass |
| M4.2 | Analytics and reporting | P2 | M3 | Domain review | Permissioned reports |
| M4.3 | Industry intelligence | P3 | M3, M10 | Data review | No core forks |

## Phase 5 — Commercial platform

| Milestone | Scope | Priority | Dependencies | Gate | Completion criteria |
|---|---|---|---|---|---|
| M5.1 | Subscription and metering model | P1 | M1.2 | Owner approval | Plans and limits enforced |
| M5.2 | Billing integration | P2 | M5.1 | Owner approval | No live payments without explicit approval |
| M5.3 | Marketplace foundations | P3 | M10 | Security review | Published modules reviewed |

## Phase 6 — Scale and launch

| Milestone | Scope | Priority | Dependencies | Gate | Completion criteria |
|---|---|---|---|---|---|
| M6.1 | Managed datastore migration | P1 | M2 | Owner approval | Reversible migration, backup verified |
| M6.2 | Observability and SLOs | P1 | M2 | Ops review | Metrics, alerts, runbooks |
| M6.3 | Controlled public launch | P2 | All above | Owner approval | Explicit launch authorisation |

## Domain coverage matrix

Every product domain is mapped to at least one milestone. This matrix is the authoritative check that no domain is omitted.

| Domain | Primary milestone | Status |
|---|---|---|
| 1 Universal Business Core | M1.1 | Implemented/verified |
| 2 Administration and Governance | M1.2 | Implemented/verified |
| 3 Global Business Intelligence Map | M4.2 | Not started |
| 4 Universal Go-to-Market Platform | M3.1 | Not started |
| 5 Idea-to-Business Engine | M3.2 | Not started |
| 6 Ownership and Rights Framework | M2.3 | Partial |
| 7 Financial Ecosystem | M3.4 | Partial (read-only) |
| 8 Capital and Investment Ecosystem | M3.4 | Not started |
| 9 Universal Communication | M2.2 | Not started |
| 10 Universal Integration Ecosystem | M1.1 | Implemented/verified |
| 11 Autonomous AI Workforce | M4.1 | Implemented/unverified |
| 12 Industry Intelligence | M4.3 | Partial (profiles) |
| 13 Human Resources | M3.3 | Partial |
| 14 Customer and Supplier Management | M3.1 | Partial (configurable) |
| 15 Projects and Operations | M3.2 | Partial (workflow) |
| 16 Documents and Knowledge | M2.3 | Missing |
| 17 Analytics and Intelligence | M4.2 | Partial |
| 18 Security and Compliance | M1.2 | Implemented/verified |
| 19 Marketplace and Developer Ecosystem | M5.3 | Missing |
| 20 Commercial Platform | M5.1 | Partial |

## Delivery gates

Every milestone must pass: implementation evidence, tests, security review, Codex review where applicable, and owner approval for consequential changes. No milestone is complete on self-report alone.
