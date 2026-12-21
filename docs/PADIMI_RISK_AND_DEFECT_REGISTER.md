# PADIMI RISK AND DEFECT REGISTER

Version: 1.0
Date: 2026-12-21
Status: Authoritative risk ledger

| ID | Type | Item | Severity | Mitigation | Owner | Status |
|---|---|---|---|---|---|---|
| R-001 | Risk | Implementation directory `/Users/mac/PadiMi-Bridge` is not under Git; work is not version-controlled or recoverable | CRITICAL | Initialise repository, commit after secret scan, define remote policy | Owner/OpenCode | OPEN |
| R-002 | Defect | Authoritative architecture specifies User 2700 / Admin 6660; current SPA runs 5173/4000 | HIGH | Owner decision: rebind services or amend architecture | Owner | OPEN |
| R-003 | Defect | Legacy `ROADMAP.md` contains repeated milestone sections (L/M/N duplicated) | MEDIUM | Consolidate into `PADIMI_ROADMAP.md`; mark legacy historical | OpenCode | OPEN |
| R-004 | Risk | Demo credentials are seeded; unacceptable for production | HIGH | Rotate/remove before any public exposure; use proper secret management | Owner | OPEN |
| R-005 | Risk | SQLite single-node persistence cannot meet production scale | MEDIUM | Plan managed datastore migration with reversible script | Owner/OpenCode | OPEN |
| R-006 | Gap | No Codex independent review gate executed for current work | HIGH | Run Codex review of docs and security controls | Codex | OPEN |
| R-007 | Gap | AI L1–L4 permission tests missing | HIGH | Add dedicated conformance suite | OpenCode | OPEN |
| R-008 | Gap | Workflow engine and integration live connectivity unverified | MEDIUM | Add tests; document supported standards and limits | OpenCode | OPEN |
| R-009 | Risk | Browser UI uses single combined app; approved model requires separate user/admin applications | MEDIUM | Owner decision and staged implementation | Owner | OPEN |
| R-010 | Risk | External financial transactions could be attempted without approval controls | CRITICAL | Keep financial writes disabled; owner approval required | Owner | CONTROL IN PLACE |
| R-011 | Gap | No automated backup verification schedule | MEDIUM | Add scheduled backup + restore test | OpenCode | OPEN |
| R-012 | Gap | Master documentation not yet independently reviewed for consistency | MEDIUM | Codex review | Codex | OPEN |

## Severity definitions

- CRITICAL: blocks any production or consequential action.
- HIGH: must be resolved before next milestone acceptance.
- MEDIUM: track and schedule; may block specific milestones.
- LOW: improvement.

No item is marked resolved without evidence.
