# PADIMI TESTING AND ACCEPTANCE

Version: 1.0
Date: 2026-12-21
Status: Authoritative testing standard and current evidence

## 1. Test inventory (current)

Command: `cd /Users/mac/PadiMi-Bridge && node --test test/*.test.mjs`
Result at 2026-12-21: **32 tests, 32 pass, 0 fail**.

| File | Coverage |
|---|---|
| `test/access-control.test.mjs` | Platform admin, business admin, employee restrictions, multi-org roles, tenant isolation, cross-tenant rejection, role changes, privilege elevation, audit logging (12 tests) |
| `test/auth.test.mjs` | Valid/invalid credentials, email login, hashed passwords, session issue/validation/destruction, identity list (6 tests) |
| `test/approval.test.mjs` | Bridge approval workflow, rejected approvals, diff application restrictions |
| `test/bridge.test.mjs` | Bridge health, MCP tool discovery, read-only tools, redaction, concurrent task prevention |

## 2. Required test categories

| Category | Current status | Requirement |
|---|---|---|
| Unit tests | PARTIAL | Domain-level unit tests for each module |
| Integration tests | MISSING | API-to-database and cross-module tests |
| End-to-end tests | MISSING | Browser-driven user journeys |
| Tenant-isolation tests | PRESENT | 12 access-control tests pass |
| Security tests | PARTIAL | Redaction, approval, RBAC; needs external audit by Codex |
| Performance tests | MISSING | Baseline latency/throughput tests |
| AI permission tests | MISSING | Dedicated L1–L4 conformance suite |
| Milestone acceptance | PARTIAL | Self-reported acceptance reports exist; independent verification missing |

## 3. Milestone acceptance requirements

A milestone is accepted only when:
1. Implementation evidence exists (exact files and commands).
2. Relevant tests pass.
3. Security-sensitive changes have Codex review.
4. Owner approval is recorded for consequential changes.
5. Risks/defects are dispositioned.
6. Progress and changelog are updated.

## 4. Known evidence gaps

- Workflow engine has no dedicated automated test.
- AI modules have no dedicated permission/approval test suite.
- No external integration connectivity test.
- No browser E2E suite.
- Acceptance reports in `results/` are self-generated, not independently verified.

## 5. Verification commands

```bash
cd /Users/mac/PadiMi-Bridge
node --test test/*.test.mjs
curl -s http://127.0.0.1:4000/api/health
curl -s http://127.0.0.1:5173/ -o /dev/null -w '%{http_code}'
```
