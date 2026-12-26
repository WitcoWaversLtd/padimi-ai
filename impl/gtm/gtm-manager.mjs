import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

const STAGES = { new: ["qualified", "lost"], qualified: ["proposal", "lost"], proposal: ["won", "lost"], won: [], lost: [] };
const WEIGHTS = { industry: 30, employeeCount: 20, annualRevenue: 20, signals: 30 };

export class GtmManager {
  constructor({ db, dbPath = resolve(process.cwd(), "database.sqlite"), can } = {}) {
    this.db = db || new Database(dbPath);
    this.can = typeof can === "function" ? can : () => false;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS gtm_icp_profiles (
        icp_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, name TEXT NOT NULL,
        criteria TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS gtm_prospects (
        prospect_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, icp_id TEXT,
        name TEXT NOT NULL, attributes TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'new',
        score REAL NOT NULL DEFAULT 0, segment TEXT NOT NULL DEFAULT 'low',
        created_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS gtm_audit_events (
        event_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, actor_user_id TEXT NOT NULL,
        action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
        details TEXT, occurred_at TEXT NOT NULL
      );
    `);
  }
  assertAllowed(tenantId, userId, permission) {
    let ok = false;
    try { ok = this.can(tenantId, userId, permission) === true; } catch { ok = false; }
    if (!ok) throw new Error("forbidden");
  }
  audit(tenantId, userId, action, targetType, targetId, details = null) {
    this.db.prepare("INSERT INTO gtm_audit_events (event_id, tenant_id, actor_user_id, action, target_type, target_id, details, occurred_at) VALUES (?,?,?,?,?,?,?,?)")
      .run(randomUUID(), tenantId, userId, action, targetType, targetId, details ? JSON.stringify(details) : null, new Date().toISOString());
  }
  parse(v) { return typeof v === "string" ? JSON.parse(v) : (v || {}); }
  mapProspect(r) {
    if (!r) return null;
    return { id: r.prospect_id, tenantId: r.tenant_id, icpId: r.icp_id, name: r.name,
      attributes: this.parse(r.attributes), stage: r.stage, score: r.score, segment: r.segment,
      createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at };
  }
  fetchProspect(tenantId, prospectId) {
    return this.mapProspect(this.db.prepare("SELECT * FROM gtm_prospects WHERE tenant_id = ? AND prospect_id = ?").get(tenantId, prospectId));
  }
  getICP(tenantId, icpId) {
    if (!icpId) return null;
    const r = this.db.prepare("SELECT * FROM gtm_icp_profiles WHERE tenant_id = ? AND icp_id = ?").get(tenantId, icpId);
    return r ? { id: r.icp_id, criteria: this.parse(r.criteria) } : null;
  }
  computeScore(criteria, attributes) {
    const c = this.parse(criteria), a = this.parse(attributes);
    let score = 0;
    const industries = Array.isArray(c.industries) ? c.industries : (c.industry ? [c.industry] : []);
    if (industries.includes(a.industry)) score += WEIGHTS.industry;
    const emp = Number(a.employeeCount);
    if ((c.employeeMin !== undefined || c.employeeMax !== undefined) && emp >= (c.employeeMin ?? 0) && emp <= (c.employeeMax ?? Infinity)) score += WEIGHTS.employeeCount;
    const rev = Number(a.annualRevenue);
    if ((c.revenueMin !== undefined || c.revenueMax !== undefined) && rev >= (c.revenueMin ?? 0) && rev <= (c.revenueMax ?? Infinity)) score += WEIGHTS.annualRevenue;
    const wanted = Array.isArray(c.signals) ? c.signals : [], have = Array.isArray(a.signals) ? a.signals : [];
    if (wanted.length) score += Math.round(WEIGHTS.signals * wanted.filter(s => have.includes(s)).length / wanted.length);
    return { score, segment: score >= 70 ? "high" : score >= 40 ? "medium" : "low" };
  }
  defineICP(tenantId, userId, { id = randomUUID(), name, criteria = {} }) {
    this.assertAllowed(tenantId, userId, "gtm.icp.manage");
    if (!name) throw new Error("name_required");
    const now = new Date().toISOString();
    this.db.prepare("INSERT INTO gtm_icp_profiles (icp_id, tenant_id, name, criteria, created_by, created_at) VALUES (?,?,?,?,?,?)")
      .run(id, tenantId, String(name), JSON.stringify(criteria), userId, now);
    this.audit(tenantId, userId, "icp.defined", "gtm_icp_profiles", id, { name });
    return { id, tenantId, name: String(name), criteria, createdBy: userId, createdAt: now };
  }
  createProspect(tenantId, userId, { id = randomUUID(), icpId = null, name, attributes = {} }) {
    this.assertAllowed(tenantId, userId, "gtm.prospect.create");
    if (!name) throw new Error("name_required");
    const icp = this.getICP(tenantId, icpId);
    if (icpId && !icp) throw new Error("icp_not_found");
    const { score, segment } = this.computeScore(icp ? icp.criteria : {}, attributes);
    const now = new Date().toISOString();
    this.db.prepare("INSERT INTO gtm_prospects (prospect_id, tenant_id, icp_id, name, attributes, stage, score, segment, created_by, created_at, updated_at) VALUES (?,?,?,?,?,'new',?,?,?,?,?)")
      .run(id, tenantId, icpId, String(name), JSON.stringify(attributes), score, segment, userId, now, now);
    this.audit(tenantId, userId, "prospect.created", "gtm_prospects", id, { icpId, score, segment });
    return this.fetchProspect(tenantId, id);
  }
  listProspects(tenantId, userId) {
    this.assertAllowed(tenantId, userId, "gtm.prospect.read");
    return this.db.prepare("SELECT * FROM gtm_prospects WHERE tenant_id = ? ORDER BY created_at, prospect_id").all(tenantId).map(r => this.mapProspect(r));
  }
  getProspect(tenantId, userId, prospectId) {
    this.assertAllowed(tenantId, userId, "gtm.prospect.read");
    return this.fetchProspect(tenantId, prospectId);
  }
  scoreProspect(tenantId, userId, prospectId) {
    this.assertAllowed(tenantId, userId, "gtm.prospect.score");
    const p = this.fetchProspect(tenantId, prospectId);
    if (!p) return null;
    const icp = this.getICP(tenantId, p.icpId);
    const { score, segment } = this.computeScore(icp ? icp.criteria : {}, p.attributes);
    this.db.prepare("UPDATE gtm_prospects SET score = ?, segment = ?, updated_at = ? WHERE tenant_id = ? AND prospect_id = ?")
      .run(score, segment, new Date().toISOString(), tenantId, prospectId);
    this.audit(tenantId, userId, "prospect.scored", "gtm_prospects", prospectId, { score, segment });
    return this.fetchProspect(tenantId, prospectId);
  }
  transitionStage(tenantId, userId, prospectId, nextStage) {
    this.assertAllowed(tenantId, userId, "gtm.prospect.transition");
    const p = this.fetchProspect(tenantId, prospectId);
    if (!p) return null;
    if (!STAGES[p.stage] || !STAGES[p.stage].includes(nextStage)) throw new Error("invalid_stage_transition");
    this.db.prepare("UPDATE gtm_prospects SET stage = ?, updated_at = ? WHERE tenant_id = ? AND prospect_id = ?")
      .run(nextStage, new Date().toISOString(), tenantId, prospectId);
    this.audit(tenantId, userId, "prospect.stage_changed", "gtm_prospects", prospectId, { from: p.stage, to: nextStage });
    return this.fetchProspect(tenantId, prospectId);
  }
}
