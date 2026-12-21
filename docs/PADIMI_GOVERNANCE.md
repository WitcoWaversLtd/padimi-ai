# PADIMI GOVERNANCE

Version: 1.0
Date: 2026-12-21
Owner: Witco Wavers Ltd
Status: Binding governance rules for all PadiMi work

## 1. Decision authority

| Role | Authority |
|---|---|
| Owner (Witco Wavers Ltd) | Final authority: major product/business decisions, major architecture changes, security-sensitive approvals, production deployment, external financial commitments, spending, credential rotation |
| ChatGPT | Product strategy, architecture planning, task definition, coordination, technical decisions within approved authority, milestone evaluation |
| OpenCode | Sole code implementation authority: feature development, bug fixing, refactoring, documentation updates, test execution, implementation evidence |
| Codex | Independent testing, code review, security auditing, architecture review, defect reporting, verification of corrections. READ-ONLY — must not modify code |
| Bridge | Approval-gated execution channel for agent tasks; does not itself grant write authority |

## 2. Change management

1. Work is defined as a task in `PADIMI_TASK_REGISTER.md` before implementation.
2. OpenCode inspects existing files before modifying them.
3. Changes are small, reviewable and evidence-backed.
4. No two implementation processes may write to the same files concurrently.
5. Parallel work is allowed only with explicit workstream ownership, isolated files/branches and controlled integration.
6. Tests must be run before a task is marked complete.
7. Consequential changes require owner approval before being applied.

## 3. Implementation rules

- Do not overwrite uncommitted or unauthorised work.
- Do not invent functionality to make an interface appear complete.
- Preserve functioning capabilities.
- Document architectural decisions in `PADIMI_ARCHITECTURE_DECISIONS.md`.
- Record defects and risks in `PADIMI_RISK_AND_DEFECT_REGISTER.md`.
- Keep the repository and version-controlled records authoritative.

## 4. Security-sensitive approvals

Owner approval is mandatory for: authentication/authorisation model changes, tenant-isolation changes, credential or secret handling changes, production data access, external financial actions, deployment, public exposure, destructive migrations.

## 5. Deployment approvals

No deployment, remote push, production data change or public exposure without explicit owner approval. Development servers on loopback are permitted for verification.

## 6. Escalation

Escalate to the owner when: authority is ambiguous; a change affects multiple domains; security or financial controls are involved; Codex reports a critical finding; evidence conflicts with historical milestone claims; or implementation cannot proceed without a decision.

## 7. Governance currently working

- Role-based access with platform/business/employee scopes enforced server-side.
- Admin operation logging.
- Bridge approval gates (`approve_task`, `decide_change`, `apply_approved_change` with confirmation).
- Automated test suite.

## 8. Governance still missing

- Implementation directory under version control.
- Formal Codex review gate in the delivery pipeline.
- Task register linked to commits/evidence.
- Owner approval records for architecture decisions ADR-style.
- Development control centre view inside the admin UI.
