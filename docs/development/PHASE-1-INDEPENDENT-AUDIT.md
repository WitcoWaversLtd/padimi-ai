# PADI MI — INDEPENDENT PHASE 1 SPECIFICATION AUDIT

Version: 1.0
Status: **Independent review report — not implementation authorisation**
Reviewer role: independent technical auditor
Subject: `docs/development/PHASE-1-TECHNICAL-SPECIFICATION.md` v1.0 (1,267 lines), including approved Option C and all scalability/performance requirements
Cross-check sources: `AGENTS.md`, `README.md`, `docs/PROJECT-CHARTER.md`, `docs/architecture/SYSTEM-ARCHITECTURE.md` v0.3 (including §37 conditional approval)

---

## 1. Executive assessment

The Phase 1 specification is a substantial, well-organised engineering document. It correctly preserves the approved business architecture, multi-business isolation principles, L1–L4 model, mandatory responsive User PWA, separated Admin application, approved palette and development ports. It clearly states that it is **not** implementation authorisation, that no control is verified, and that architecture §37 approval did not resolve technology or provider decisions. The §17–§22 additions translate the mandatory engineering principles into concrete modules, dependency rules, capacity scenarios, controlled-execution controls, performance budgets and staged tests.

However, the audit identified **one CRITICAL**, **six HIGH**, fifteen MEDIUM, four LOW and four IMPROVEMENT findings. The most serious issues are:

- a mixed tenant/platform audit table combined with FORCE RLS, which can make platform audit invisible or tenant audit cross-visible (AUDIT-01);
- rate limiting placed before authentication, making per-user/per-business quotas impossible at that point and risking throttling of critical auth paths (AUDIT-02);
- no persistent revocation record in the proposed schema, so Redis loss could restore access to revoked principals (AUDIT-03);
- a role catalogue without explicit permission bounds, allowing possible privilege escalation (AUDIT-04);
- a 100-million-user objective expressed as underived planning bands with no AI workload model and no quantitative cost estimates (AUDIT-05, AUDIT-06, AUDIT-07).

None of these is a verified defect in running software — no software exists. They are defects and gaps in the **specification** that must be corrected before it can safely govern implementation.

**Recommendation: CONDITIONALLY APPROVE** the specification subject to the corrections in §4. It is not approved for implementation; Phase 1 remains unauthorised under architecture §37.4.

---

## 2. Scope and method

Reviewed: the entire Phase 1 specification (§0–§23) and the four governing documents. Checked: architectural consistency, isolation and database security, IAM and admin separation, AI governance, Option C code organisation, 100M-user scenarios, overload protection, performance budgets, PWA/Admin behaviour, environments/DR, tests, technology decisions, staging and cost.

Not performed: no code written, no package installed, no migration or table created, no server or external service started, no load or security test executed, no production connection, no change to any file other than this report. No performance or security behaviour is claimed as verified.

Severity meanings: **CRITICAL** = can break a core security invariant; **HIGH** = can cause serious security, capacity or governance failure; **MEDIUM** = design gap or inconsistency with material consequence; **LOW** = clarity or completeness defect; **IMPROVEMENT** = recommended enhancement.

---

## 3. Findings register

| ID | Severity | Section | Problem | Consequence | Recommended correction | Blocks implementation? |
|---|---|---|---|---|---|---|
| AUDIT-01 | **CRITICAL** | §5.2, §5.3, §5.4, §7.3 | `audit_event` is described as "Mixed; tenant rows carry `business_id`", while §5.3 applies FORCE RLS with `business_id = current_setting(...)` to tenant tables. A single table containing both tenant rows and platform rows with no `business_id` cannot satisfy that policy safely. | Either platform audit rows become invisible to every RLS-scoped role, or tenant audit rows become visible across businesses if the table is treated as non-tenant. Audit integrity and confidentiality are both at risk. | Split into `tenant_audit_event` (tenant-scoped, `business_id`, FORCE RLS, `USING`/`WITH CHECK`) and `platform_audit_event` (non-tenant, restricted reader role). Grant INSERT-only to the audit role; revoke UPDATE/DELETE at database level. Define reader roles explicitly. | **Yes — Stage 2 and Stage 6** |
| AUDIT-02 | **HIGH** | §9.2 step 3; §4.2; §19.2 | Rate limiting is step 3, before authentication (step 4) and tenant resolution (step 6), yet §19.2 requires per-user and per-business quotas. | Per-user/per-business limits cannot be applied before identity exists; a generic pre-auth limiter can throttle authentication, tenant access and health traffic, contradicting §19.2 priority protection. | Use two-stage limiting: coarse pre-auth (IP/global, with auth/health exempt from aggressive shedding) and authoritative post-auth limits after tenant resolution, keyed by subject, business and client. | **Yes — Stage 6** |
| AUDIT-03 | **HIGH** | §4.2, §4.6, §5.2 | The denylist is Redis-backed, but no authoritative revocation or grant-version record appears in the proposed schema. | If Redis is lost or restarted, revocations may disappear while short-lived tokens remain valid; revoked users could regain privileged access until manual cleanup. | Add persistent revocation/grant-version state (table or version field on `grant`/`session_record`), define rebuild-on-Redis-loss, and add a test for revocation surviving cache loss. | **Yes — Stage 3** |
| AUDIT-04 | **HIGH** | §4.4, §7.2, §10.1 | Role catalogue gives `business_admin` "L1–L3" and "can manage memberships" but does not define maximum permit level, inheritance rules, platform/group grant prohibitions, or map `platform_admin` "Administrative" to L1–L4. | A business administrator could grant a level above their own or create cross-business grants; "Administrative" outside the L1–L4 ontology creates an unmodelled authority path. | Publish a role→permit matrix: max level per role, explicit prohibition on granting platform or `group:*` grants, two-person approval for L3 grants, and reserved `group:aggregate` not exercisable in Phase 1. | **Yes — Stage 5** |
| AUDIT-05 | **HIGH** | §18.2, §18.4 | Capacity bands are underived. At 100M users, 3M–15M DAU and 250k–1M peak concurrent imply 8–33% simultaneity, inconsistent with earlier stages; RPS, DB TPS and job rates have no stated request mix or read/write ratio. | The capacity model cannot justify infrastructure or budget decisions, and the "100M" statement is unsubstantiated despite the §21.3 evidence gate. | Publish a workload model: activity ratios, requests per active user per minute, read/write ratio, payload sizes, peak-to-average factor, and derive each band from these inputs. | No for Phase 1 code; **yes for owner capacity acceptance** |
| AUDIT-06 | **HIGH** | §18.2, §10.3, §1.3 | "Simultaneous comms/AI streams ≤500k" is given with no AI workload model: no tokens/s, model tier, provider rate limits, cost per million tokens or concurrency caps. AI is out of Phase 1 scope. | AI cost and concurrency remain unmanaged; conflicts with architecture decision D-028 and cannot support future gateway design. | Add a separate AI/comms workload model with token rates, provider limits, cost envelopes and explicit phase attribution (Phase 3/4/5). | No for Phase 1; **yes for budget decision** |
| AUDIT-07 | **HIGH** | §18.3, §22.1, §22.3 | All cost content is qualitative ("moderate", "dominated by egress"). No numeric ranges, currency, assumptions or budgets for any growth stage. | Owner cannot choose hosting, database or observability options; the requirement to explain cost implications of each scenario is only partially met. | Provide stage-wise cost ranges with stated assumptions (compute, DB, storage, egress, observability, comms, AI), currency and cost controls; link to decision IDs. | No for Phase 1 code; **yes for P1-D01/D03/D14** |
| AUDIT-08 | MEDIUM | §2.1, §2.2, §5.2, §19.2, §19.4 | `job_outbox` exists and §19 requires bounded workers, but no worker/job module is defined in the module table or component diagram. | Controlled execution requirements have no owning component; implementation may add unbounded ad hoc workers later. | Add a `jobs` module and worker component with bounded concurrency, priority classes and DLQ; include in Stage 6 deliverables. | **Yes — Stage 6** |
| AUDIT-09 | MEDIUM | §5.2, §15 P1-D15 | Schema labels `job_outbox` "(no broker)" while event-bus policy is DECISION REQUIRED. | A pending decision is silently resolved in the schema. | Make job storage conditional on P1-D15; state "no broker initially, Redis Streams if approved" explicitly. | Yes if P1-D15 unresolved at Stage 2 |
| AUDIT-10 | MEDIUM | §20.2 vs §1.3, §11.1 | RUM is planned "after deployment", but production deployment is explicitly out of Phase 1. | Acceptance wording implies evidence that Phase 1 cannot produce. | State that Phase 1 prepares RUM instrumentation only; collection begins after separately authorised deployment. | No — wording only |
| AUDIT-11 | MEDIUM | §20.1 | LCP ≤2.5 s and "initial page load <2 s" overlap, and "initial page load" is undefined. | Two conflicting pass criteria for the same page. | Define the second metric (e.g., FCP or TTI) precisely or remove it; keep LCP as the primary loading metric. | Yes for budget acceptance |
| AUDIT-12 | MEDIUM | §20.1, §20.2, §15 | Performance budgets and measurement profile are [RECOMMENDED]/[PROPOSED] and "must be fixed before pass/fail", but no owner decision ID exists to accept them. | Stage 9/10 cannot have an approved pass criterion. | Add P1-D23 for performance budgets and test profile. | **Yes — Stage 9/10** |
| AUDIT-13 | MEDIUM | §20.3, arch §10.7, §4.2 | Phase 1 API caching is told to use tenant-safe keys by referencing the AI key composition (`business_id`, `agent_id`, `policy_version`, `prompt_version`, `input_hash`), which is AI-specific and incomplete for ordinary API reads. | Stale authorised responses after revocation, or cross-tenant API cache collisions. | Define a Phase 1 API cache key: `business_id`, subject/grant version, policy version, locale, route+query hash; define invalidation on logout, switch and revocation. | **Yes — Stage 6** |
| AUDIT-14 | MEDIUM | §13 Stage 1, §15 P1-D21 | Stage 1 acceptance requires "all P1 decisions in §15 that block Phase 1" resolved, but P1-D21 is Phase 1 acceptance at Stage 10. | Stage 1 can never satisfy its own acceptance criterion. | Scope Stage 1 to P1-D01–D05, D14, D15; move P1-D21 to Stage 10 only. | Yes — Stage 1 wording |
| AUDIT-15 | MEDIUM | §12.5 | RLS test setup does not include an explicit cross-tenant INSERT/UPDATE case; "missing WITH CHECK" appears only as a failure condition. | A write-policy defect could pass the test suite. | Add explicit write cases: insert into business B from A context, update/delete B rows from A context, and `WITH CHECK` absence check. | **Yes — Stage 2** |
| AUDIT-16 | MEDIUM | §3.1, §4.1, §15 P1-D08 | Business registration creates an initial `business_admin` grant bound to a named subject, but subject provisioning order and self-registration are unresolved. | Provisioning cannot be executed deterministically; may create grants before identity exists. | Define subject creation first in IdP, then business registration, and grant binding only after subject link; resolve P1-D08. | **Yes — Stage 4** |
| AUDIT-17 | MEDIUM | §4.1 vs arch §8.9 | Stage 3 lists "IdP webhook verification" as a deliverable, but §4.1 does not carry forward signature verification, replay protection, timestamp validation or failure handling. | Implementation may omit webhook authenticity controls despite the architecture requirement. | Add explicit webhook requirements to §4.1 referencing arch §8.9 and §12.7 tests. | **Yes — Stage 3** |
| AUDIT-18 | MEDIUM | §10.3, arch §10.10 | AI cache-key components are reserved, but the requirement to disable the gateway cache if it cannot be tenant-keyed is not carried forward. | Later gateway selection could be made without the safety condition. | Add explicit condition: gateway cache must use the full key or be disabled. | No for Phase 1; improvement for Phase 3 |
| AUDIT-19 | MEDIUM | §19.2 | Per-business queue partitions, weights and connection-pool limits are asserted without an implementation mechanism. | Noisy-neighbour protection may be unimplemented; cannot be tested. | Define mechanism (per-tenant semaphore/pool limits or pooler routing) and add a contention test. | **Yes — Stage 6** |
| AUDIT-20 | MEDIUM | §15, §22.3 | Capacity assumptions in §18.2 are called owner decisions but have no decision ID. | No auditable record for accepting or rejecting the workload model. | Add P1-D24 for capacity workload model. | Yes for owner acceptance |
| AUDIT-21 | MEDIUM | §2.1, §17.6, §15 | pnpm workspace, dependency-cruiser, ESLint boundaries and Terraform are [RECOMMENDED]; §17.6 says tool choice needs owner acceptance under §15, but §15 has no tooling decision. | The §17.6 implementation gate has no decision to reference. | Add P1-D25 for development/CI tooling or fold into P1-D05. | **Yes — Stage 6 gate** |
| AUDIT-22 | MEDIUM | §21.1, §21.2 | Test data volume and tenant mix are required in reporting but not defined in the test plan. | Load and RLS tests are not reproducible; pass/fail depends on undocumented data size. | Define synthetic dataset sizes and tenant mix for each test class. | Yes for test execution |
| AUDIT-23 | LOW | §16 item 4 | Bare reference "§34-equivalent security matrices"; the specification has no §34 (the architecture does). Omits later-phase matrices without saying so. | Ambiguous cross-reference; reviewer may look in the wrong document. | Change to "arch §34"; state that AI cache/prompt-injection/PII matrices apply in Phases 2–4. | No |
| AUDIT-24 | LOW | §12.1, §12.2 | Inconsistent test tables: §12.2 lacks Failure condition and Evidence columns; §12.1 has no explicit positive pass criterion for login. | Uneven evidence quality. | Use one test-matrix format; state positive and negative pass criteria. | No |
| AUDIT-25 | LOW | §18.4 | Text contains non-English characters: "must支持 (must support)". | Document quality defect. | Replace with English only. | No |
| AUDIT-26 | LOW | §17.0, §15 P1-D22 | Option C is recorded as approved, but Options A/B were never supplied; the document records only the approved direction and supplied guidelines. | Owner may intend a different Option C definition. | Ask owner to confirm that §17.0–§17.5 accurately captures the approved Option C. | No — confirmation recommended |
| AUDIT-27 | IMPROVEMENT | §5.6, §12.10 | DR drill covers restore and RLS only; no backup encryption, key rotation or backup-purge verification. | Backup confidentiality and decommissioning remain untested. | Add backup encryption and purge checks to the recovery test. | No |
| AUDIT-28 | IMPROVEMENT | §22.2, AGENTS.md §3 | No branching, commit-milestone or code-review strategy, despite AGENTS.md requiring meaningful Git commits and review discipline. | Reviewability and change control depend on undocumented conventions. | Add a short Git workflow and review-gate section. | No |
| AUDIT-29 | IMPROVEMENT | §7.2, §19.2 | Approval is listed as a critical queue class although approvals/workflows are Phase 6. | Minor phase confusion in priority model. | State Phase 1 priority classes explicitly; add approvals at Phase 6. | No |
| AUDIT-30 | IMPROVEMENT | §20.2 | Nigerian network figures (150–300 ms RTT, 1–5 Mbps) are proposed without a cited measurement source; "packet loss variation" is undefined. | Performance comparability is weak. | Cite a reference profile or define ranges and loss percentages. | No |

---

## 4. Required corrections

### Priority 1 — before any implementation is authorised

1. **AUDIT-01** — separate tenant and platform audit stores; database-enforced append-only audit.
2. **AUDIT-02** — two-stage rate limiting with protected auth/tenant/health paths.
3. **AUDIT-03** — persistent revocation state and rebuild behaviour on cache loss.
4. **AUDIT-04** — role→permit matrix with level ceilings and grant prohibitions.
5. **AUDIT-08, AUDIT-19** — define the jobs/worker component and concrete per-business isolation mechanism.
6. **AUDIT-13** — define Phase 1 API cache keys and invalidation.
7. **AUDIT-15, AUDIT-17** — add cross-tenant write tests and IdP webhook authenticity requirements.
8. **AUDIT-14, AUDIT-16** — correct Stage 1 acceptance scope and provisioning sequence.

### Priority 2 — before owner acceptance of the specification

9. **AUDIT-05, AUDIT-06, AUDIT-07, AUDIT-20** — produce a derived workload model, an AI/comms workload model and quantitative stage cost estimates with decision IDs.
10. **AUDIT-10, AUDIT-11, AUDIT-12** — resolve performance metric definitions, RUM wording and add P1-D23.
11. **AUDIT-21** — add a tooling decision; satisfy the §17.6 gate.
12. **AUDIT-22** — define test data volumes and tenant mix.

### Priority 3 — quality improvements

13. **AUDIT-09, AUDIT-18, AUDIT-23–AUDIT-30** — conditional job storage wording, gateway-cache condition, cross-reference corrections, uniform test tables, typo removal, Option C confirmation, backup checks, Git workflow, phase labels and network-profile sourcing.

---

## 5. Unresolved owner decisions

Existing blockers from the specification: **P1-D01** hosting, **P1-D02** IdP, **P1-D03** database hosting/physical isolation, **P1-D04** secrets manager, **P1-D05** core stack, **P1-D06** tenant transport, **P1-D07** token lifetime/revocation ceiling, **P1-D08** registration model, **P1-D09** MFA factors, **P1-D10** role catalogue, **P1-D11** approver rule, **P1-D12** break-glass expiry, **P1-D13** RPO/RTO, **P1-D14** observability, **P1-D15** event bus, **P1-D16** API sunset, **P1-D17** design system, **P1-D18** accessibility/localisation, **P1-D19** rate limits, **P1-D20** PWA device matrix, **P1-D21** Phase 1 acceptance. Only **P1-D22** (Option C) is resolved.

Additional decisions recommended by this audit:

| Decision ID | Decision required | Why it blocks |
|---|---|---|
| P1-D23 | Performance budgets and measurement profile acceptance | Stage 9/10 pass criteria are undefined without it |
| P1-D24 | Capacity workload model ratios and AI/comms workload model | Makes §18.2 and §18.3 actionable and auditable |
| P1-D25 | Development and CI tooling acceptance | Required to satisfy §17.6 implementation gate |
| P1-D26 | Audit store model (separate tenant/platform tables, append-only enforcement) | Resolves AUDIT-01 before Stage 2 |
| P1-D27 | Phase 1 API cache key and invalidation policy | Resolves AUDIT-13 before Stage 6 |

Later-phase decisions remain: Nigerian providers, data residency, Temporal, analytics thresholds, AI budgets/gateway/orchestration, native app timing, voice step-up, consent windows, notification providers, group minimum size and memory retention.

---

## 6. Final recommendation

**CONDITIONALLY APPROVE** the Phase 1 Technical Specification as an engineering plan, subject to completion of the Priority 1 and Priority 2 corrections in §4 and confirmation of the residual owner decisions in §5.

The specification is **not approved for implementation**. No technology, provider or stack is approved by this audit. Architecture §37.4 remains binding: a separate Phase 1 technical specification, implementation plan, security acceptance criteria and required owner decisions must be reviewed and approved before Phase 1 begins. All implementation gates remain outstanding. No security control or performance target in this document has been implemented, executed or verified.

---

## 7. File and change confirmation

Created: **`docs/development/PHASE-1-INDEPENDENT-AUDIT.md`** (this report).
No other file was created, modified or deleted. No code, packages, migrations, tables, servers, external services, load tests, security tests or production connections were used. The technical specification, architecture document, `AGENTS.md`, `README.md` and `docs/PROJECT-CHARTER.md` are unchanged.
