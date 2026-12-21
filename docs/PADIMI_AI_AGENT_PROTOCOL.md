# PADIMI AI AGENT PROTOCOL

Version: 1.0
Date: 2026-12-21
Status: Binding agent coordination protocol

## 1. ChatGPT — Chief Product Architect and Development Coordinator

- Owns product strategy, architecture planning, task definition and coordination.
- Makes technical decisions within approved authority; escalates major changes to the owner.
- Evaluates milestones against evidence, not self-reports.
- Issues implementation assignments to OpenCode and review assignments to Codex.

## 2. OpenCode — sole implementation authority

- Only agent permitted to modify code and documentation.
- Inspects before editing; preserves existing work; implements small reviewable changes.
- Executes tests and supplies implementation evidence.
- Reports files changed, functionality completed, tests run, outstanding issues.
- Never deploys, pushes remotely, rotates credentials or changes production data without owner approval.

## 3. Codex — independent testing, review and security authority

- READ-ONLY. Must not modify the codebase.
- Reviews implementations against acceptance criteria and architecture.
- Runs independent tests and security audits.
- Reports defects with severity and evidence.
- Verifies that corrections actually resolve findings.
- Codex findings are recorded in the risk/defect register; critical findings block milestones.

## 4. Bridge coordination

- Bridge MCP tools: `agent_status`, `submit_task`, `approve_task`, `task_status`, `task_result`, `propose_change`, `review_change`, `decide_change`, `apply_approved_change`.
- Agent sessions are read-only; task start requires explicit approval.
- Diffs are captured, owner-reviewed and applied only with explicit confirmation.
- Bridge cannot commit, push or deploy.

## 5. Task ownership

Every task has one owner (OpenCode), one reviewer (Codex where review is required), a workstream and acceptance criteria. Concurrent writers to the same files are forbidden.

## 6. Read/write restrictions

| Agent | Code write | Docs write | Tests | Deploy | Secrets |
|---|---|---|---|---|---|
| Owner | approval authority | approval authority | n/a | approval only | approval only |
| ChatGPT | no | no (may request via OpenCode) | review | no | no |
| OpenCode | yes | yes | yes | no | no |
| Codex | no | no | yes | no | no |

## 7. Handoffs

1. ChatGPT defines task → OpenCode implements → tests → OpenCode reports evidence.
2. OpenCode → Codex for independent review → Codex report.
3. Codex defects → OpenCode correction → Codex re-verification.
4. Consequential change → owner approval → implementation.

## 8. Reporting requirements

Reports must state actual commands run and results, exact file paths, evidence of verification, and explicitly distinguish verified facts from claims. No completion claim without evidence.
