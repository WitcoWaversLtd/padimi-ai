import Database from "better-sqlite3";
import { resolve } from "node:path";

const dbPath = resolve(process.cwd(), "database.sqlite");
const db = new Database(dbPath);

export function logEvent(eventType, details = {}) {
  const tenantId = details.tenantId || "system";
  const now = new Date().toISOString();
  
  const entry = {
    id: `${Date.now()}-Math.random().toString(36).slice(2, 9)`,
    timestamp: now,
    eventType,
    tenantId,
    ...details
  };
  
  if (!db.prepare(`SELECT count(*) FROM audit_logs WHERE tenant_id = ?`).get(tenantId)) {
    db.prepare(`CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      eventType TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL
    )`);
  }
  
  db.prepare(
    "INSERT INTO audit_logs (id, timestamp, eventType, tenantId, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(entry.id, now, eventType, tenantId, JSON.stringify(details), now);
  
  return entry;
}

// Common event types
logEvent("application_start", { tenantId: "system" });
logEvent("tenant_created", { tenantId: "tenant-001" });
logEvent("agent_activated", { tenantId: "tenant-001", agentId: "a1" });
logEvent("agent_suspended", { tenantId: "tenant-001", agentId: "a1" });
logEvent("tool_executed", { tenantId: "tenant-001", toolId: "t1", success: true });
logEvent("approval_requested", { tenantId: "tenant-001", approvalId: "app-1" });
logEvent("approval_approved", { tenantId: "tenant-001", approvalId: "app-1" });
logEvent("approval_revoked", { tenantId: "tenant-001", approvalId: "app-1" });

console.log("Event logging system initialized");
logEvent("milestone_m_start", { phase: "M", milestone: "L_complete" });
