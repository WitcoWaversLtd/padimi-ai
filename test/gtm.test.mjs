import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GtmManager } from "../impl/gtm/gtm-manager.mjs";

const dir = mkdtempSync(join(tmpdir(), "padimi-gtm-"));
const dbPath = join(dir, "gtm.sqlite");
const can = (tenantId, userId, permission) => tenantId === "a" && userId === "u1" && permission.startsWith("gtm.");
const m = new GtmManager({ dbPath, can });
const deny = new GtmManager({ dbPath: join(dir, "deny.sqlite") });
const criteria = { industry: "Fintech", employeeMin: 10, employeeMax: 500, revenueMin: 1e6, revenueMax: 5e7, signals: ["hiring", "funding"] };
const fit = { industry: "Fintech", employeeCount: 100, annualRevenue: 1e7, signals: ["hiring", "funding"] };
const poor = { industry: "Retail", employeeCount: 5, annualRevenue: 1e4, signals: [] };

after(() => rmSync(dir, { recursive: true, force: true }));

test("default deny forbids mutations", () => {
  assert.throws(() => deny.defineICP("a", "u1", { name: "ICP" }), /forbidden/);
});

test("permissions require valid tenant and user", () => {
  assert.throws(() => m.defineICP("b", "u1", { name: "X" }), /forbidden/);
  assert.throws(() => m.defineICP("a", "u2", { name: "X" }), /forbidden/);
});

test("deterministic weighted scoring and segments", () => {
  m.defineICP("a", "u1", { id: "icp1", name: "Target", criteria });
  assert.deepEqual(m.computeScore(criteria, fit), { score: 100, segment: "high" });
  assert.deepEqual(m.computeScore(criteria, fit), m.computeScore(criteria, fit));
  assert.deepEqual(m.computeScore(criteria, poor), { score: 0, segment: "low" });
  const mid = { industry: "Fintech", employeeCount: 100, annualRevenue: 1e4, signals: [] };
  assert.deepEqual(m.computeScore(criteria, mid), { score: 50, segment: "medium" });
});

test("tenant isolation on every query", () => {
  const p = m.createProspect("a", "u1", { id: "p1", icpId: "icp1", name: "Acme", attributes: fit });
  assert.equal(p.stage, "new");
  assert.equal(p.score, 100);
  assert.equal(p.segment, "high");
  assert.throws(() => m.getProspect("b", "u1", "p1"), /forbidden/);
  assert.throws(() => m.listProspects("b", "u1"), /forbidden/);
  assert.equal(m.listProspects("a", "u1").length, 1);
  assert.throws(() => m.scoreProspect("b", "u1", "p1"), /forbidden/);
  assert.throws(() => m.transitionStage("b", "u1", "p1", "qualified"), /forbidden/);
  assert.equal(m.db.prepare("SELECT count(*) c FROM gtm_prospects WHERE tenant_id = ?").get("b").c, 0);
  assert.throws(() => m.createProspect("a", "u1", { icpId: "missing", name: "X" }), /icp_not_found/);
});

test("explicit stage transitions only", () => {
  assert.throws(() => m.transitionStage("a", "u1", "p1", "won"), /invalid_stage_transition/);
  assert.equal(m.transitionStage("a", "u1", "p1", "qualified").stage, "qualified");
  assert.equal(m.transitionStage("a", "u1", "p1", "proposal").stage, "proposal");
  assert.equal(m.transitionStage("a", "u1", "p1", "won").stage, "won");
  assert.throws(() => m.transitionStage("a", "u1", "p1", "lost"), /invalid_stage_transition/);
});

test("persistence and audit events", () => {
  const p2 = m.createProspect("a", "u1", { id: "p2", icpId: "icp1", name: "Beta", attributes: poor });
  assert.equal(m.scoreProspect("a", "u1", "p2").score, 0);
  const reopened = new GtmManager({ dbPath, can });
  assert.equal(reopened.getProspect("a", "u1", "p1").stage, "won");
  const events = reopened.db.prepare("SELECT * FROM gtm_audit_events WHERE tenant_id = ?").all("a");
  for (const action of ["icp.defined", "prospect.created", "prospect.scored", "prospect.stage_changed"]) {
    assert.ok(events.some(e => e.action === action), `missing ${action}`);
  }
  assert.equal(reopened.db.prepare("SELECT count(*) c FROM gtm_audit_events WHERE tenant_id = ?").get("b").c, 0);
});
