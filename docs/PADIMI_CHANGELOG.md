# PADIMI CHANGELOG

Version: 1.6
Date: 2026-12-22
Status: Authoritative change record

## 2026-12-23 — Human-crafted Admin bento and phone app shell

- Replaced generic four-card Admin landing with an editorial Swiss-grid asymmetric bento (hero organisation registry panel with ledger motif + three bespoke supporting panels), hairline rules, restrained neon accent and grey surfaces.
- Applied the same editorial treatment to signed-in Admin panels (continuous instrument status strip, ruled security posture list, hairline tables, sharp corners).
- Removed all hyphens from Admin signed-out copy; on phones (<=760px) :6660 skips the bento landing and opens a compact app-like Administrator access screen with stacked console navigation. Tests: 74/74 pass.

## 2026-12-23 — Distinct visual identities and mobile UX

- Business Workspace (:2700) landing stays Black + Neon Green; repaired missing 3D video by pointing Vite `publicDir` to shared `web/public` (`/media/padimi-3d-system.mp4` now served as `video/mp4`).
- Added dedicated Grey + Neon Green Admin Centre landing (`AdminLanding`) and applied the grey/neon palette across the whole Admin Centre (landing, sign-in, sidebar, status ribbon, tables, dashboard).
- Distinct layouts: Business Workspace uses horizontal pill navigation, command-centre hero, KPI strip and AI assistant CTA; Admin Centre uses a dark-grey governance console sidebar, control strip, global status ribbon and dense monitoring tables.
- Phone/responsive polish across both landings, logins and app dashboards (stacked cards, 44px+ touch targets, horizontal nav scroll, readable tables). Tests: 72/72 pass.

## 2026-12-23 — Approved dual-application architecture (T-006 / R-002 / R-009)

- Added `apps/business-workspace/` (port 2700, strictPort) and `apps/admin-centre/` (port 6660, strictPort) as independently runnable Vite applications sharing `web/src` UI and `web/api/server.mjs` on port 4000.
- `web/src/App.jsx` now accepts `mode="business"|"admin"`: Business Workspace has no platform-admin navigation; Admin Centre requires `me.platform_admin` and renders only platform-administration views.
- Updated `package.json` scripts (`workspace`, `admin`, `api`, `dev`) and repaired broken `node_modules/.bin/vite` copy so Vite resolves `vite/dist/node/cli.js`.
- Applied owner-approved initial GTM slice (`impl/gtm/gtm-manager.mjs`, `test/gtm.test.mjs`) via Bridge proposal 7f061b4f; fixed its tenant-isolation test to assert strict `forbidden` denial.
- Added `test/dual-app.test.mjs` covering port configs, separate entry points, platform-admin permission boundary, live endpoint auth/tenant isolation and audit-record verification. Tests: 65/65 pass; live HTTP verification of all four ports and auth boundaries.
- Codex independent review 22cf486c returned REJECT (H: `can()` platform-admin tenant short-circuit; audit claim later confirmed inaccurate); corrected `can()` so tenant-scoped permissions require membership + role for all users, added live endpoint tests and audit assertion. Codex re-verification abd6785c returned ACCEPT WITH MINOR DEFECTS (audit only source-asserted); minor defect resolved with live `/api/admin/logs` endpoint assertion.

## 2026-12-21 — Foundation programme

- Created 14 master programme documents in `docs/`: master plan, product architecture, module catalog, roadmap, governance, AI agent protocol, task register, architecture decisions, testing/acceptance, risk/defect register, progress, changelog, security/privacy, commercial strategy.
- Verified 16 historical milestone claims against code, tests and database; classifications recorded in discovery report and `PADIMI_PROGRESS.md`.
- Confirmed authoritative architecture ports: User `localhost:2700`, Admin `localhost:6660`; recorded conflict with current local implementation (`5173`, `4000`) as R-002.
- Confirmed Git repository at `/Users/mac/Projects/padimi-ai` with untracked `docs/architecture/` and `docs/development/` preserved.
- Confirmed implementation at `/Users/mac/PadiMi-Bridge` is not version-controlled (R-001).
- Tests: 32/32 pass (access-control 12, auth 6, approval, bridge).

## 2026-12-22 - Development organisation activation and public site

- Public site hero rebuilt: teaser removed, rendered 3D PadiMi system video embedded full-width on desktop (`web/public/media/padimi-3d-system.mp4`, 30s, 2560x1440, 30fps, seamless loop), headline "Your whole business, one control.", neon green `#39ff14` retained, no extra background.
- 3D video produced locally by `scripts/render-3d-system-video.swift` (AVFoundation): core, four environments (Sales, Finance, Operations, Customers), AI label at core with randomized fade/scale/flicker transitions.
- Bridge hardening (D-013): `agentWritePath` ensures Codex receives no OS-level write path to the implementation repo; OpenCode keeps the configured implementation path.
- Bridge recovery fix: `restore()` now reports running tasks with the running-state message before marking them interrupted.
- Runtime permission probe: Codex write-to-repo denied; OpenCode allowed; OS temp allowed for both.
- Bounded task-chain orchestration (T-014): `submit_task` accepts up to 3 chained steps; each step is validated like an ordinary task, `{{result}}` receives the parent result, the next step auto-starts after the parent completes, and chains are not resumed after a Bridge restart.
- Programme orchestration engine (T-015): `bridge/programme.mjs` persists a task ledger and automatically advances tasks PROPOSED → APPROVED → READY → ASSIGNED → IN_PROGRESS → IMPLEMENTATION_COMPLETE → QA_REVIEW → CORRECTIONS_REQUIRED → VERIFIED → CLOSED; independent Codex review is triggered on completion, defects route back to OpenCode (max 3 attempts), and the next dependency-ready task dispatches automatically. Owner approval remains required for reserved tasks and diff application. Six programme MCP tools added; `config/programme.json` is the execution ledger.
- Tests: 47/47 pass (10 new regression tests).

- T-016 audit corrections: transition validator (invalid transitions rejected), stricter PASS-only verdict parsing, dependency existence/cycle validation, cross-process ledger lock for every mutation with reload-under-lock, ownership-safe stale-lock removal, exactly three correction attempts with explicit `RESET-CEILING` override, bounded automatic requeue of interrupted jobs (also while paused), orphan-job tracking, and an extended reserved-decision heuristic. Documented R-016: local stdio MCP has no owner identity.
- Tests: 51/51 pass.

- T-016 follow-up corrections: atomic ledger writes (temp file + rename), loud failure on unreadable/corrupt ledgers, durable job record before external approval, and removal of the correction-ceiling reset path (owner must raise `maxAttempts` explicitly).

- T-016 final corrections: capped recovery for persisted INTERRUPTED tasks, contained review/correction handoff failures (BLOCKED instead of escaping), and owner-checked lock release via per-acquisition token.
- Tests: 52/52 pass.

## Prior implementation changes (from legacy roadmap, historical)

- Foundations #1–#10 implemented (dashboard, tenancy, modules, workflow, integration, AI permissions, security).
- Milestones I–N reported complete; evidence levels vary — see verification classification.
- Administrative architecture corrected: Platform Admin / Business Admin / employee scopes; credentials login; tenant-scoped API; admin operation log.
- UI refined: black/white themes, neon accents, Share Tech Mono brand font, Jost informational text, inline page guidance.

## Rules

- Every significant change must be recorded here with date and evidence.
- This changelog is authoritative; legacy `ROADMAP.md` is historical.
