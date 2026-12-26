import Database from "better-sqlite3";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dbPath = resolve(root, "database.sqlite");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("synchronous = NORMAL");

export const PLATFORM_PERMISSIONS = Object.freeze([
  "platform.organisations.manage",
  "platform.subscriptions.manage",
  "platform.users.manage",
  "platform.modules.manage",
  "platform.integrations.manage",
  "platform.agents.monitor",
  "platform.audit.view",
  "platform.performance.view",
  "platform.settings.manage",
]);

export const TENANT_PERMISSIONS = Object.freeze([
  "tenant.view",
  "tenant.organise.manage",
  "tenant.employees.manage",
  "tenant.roles.manage",
  "tenant.modules.manage",
  "tenant.workflows.manage",
  "tenant.integrations.manage",
  "tenant.agents.supervise",
  "tenant.audit.view",
  "tenant.reports.view",
  "tenant.settings.manage",
]);

export const ROLE_PERMISSIONS = Object.freeze({
  platform_admin: [...PLATFORM_PERMISSIONS, ...TENANT_PERMISSIONS],
  business_admin: [...TENANT_PERMISSIONS],
  manager: ["tenant.view", "tenant.reports.view", "tenant.employees.manage", "tenant.workflows.manage", "tenant.audit.view"],
  employee: ["tenant.view", "tenant.reports.view"],
});

try { db.exec("ALTER TABLE tenants ADD COLUMN status TEXT NOT NULL DEFAULT 'active'"); } catch {}
try { db.exec("ALTER TABLE access_users ADD COLUMN username TEXT"); } catch {}
try { db.exec("ALTER TABLE access_users ADD COLUMN password_salt TEXT"); } catch {}
try { db.exec("ALTER TABLE access_users ADD COLUMN password_hash TEXT"); } catch {}
try { db.exec("ALTER TABLE auth_sessions ADD COLUMN last_seen_at TEXT"); } catch {}

export const DEMO_PASSWORD = "PadiMi2026!";

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return { salt, hash: scryptSync(password, salt, 64).toString("hex") };
}

function verifyPassword(password, salt, hash) {
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, "hex");
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

db.exec(`
CREATE TABLE IF NOT EXISTS access_users (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  is_platform_admin INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS access_memberships (
  membership_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  role_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, tenant_id),
  FOREIGN KEY (user_id) REFERENCES access_users(user_id)
);
CREATE TABLE IF NOT EXISTS role_permissions (
  role_key TEXT NOT NULL,
  permission_key TEXT NOT NULL,
  allowed INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (role_key, permission_key)
);
CREATE TABLE IF NOT EXISTS admin_operation_log (
  log_id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  scope TEXT NOT NULL,
  tenant_id TEXT,
  operation TEXT NOT NULL,
  target TEXT,
  result TEXT NOT NULL,
  details TEXT,
  occurred_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS platform_subscriptions (
  subscription_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  plan TEXT NOT NULL,
  status TEXT NOT NULL,
  seats INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES access_users(user_id)
);
CREATE TABLE IF NOT EXISTS business_profiles (
  tenant_id TEXT PRIMARY KEY,
  description TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  objectives TEXT NOT NULL DEFAULT '',
  team_size TEXT NOT NULL DEFAULT '',
  tools TEXT NOT NULL DEFAULT '',
  recommendation TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
);
`);

function seed() {
  const now = new Date().toISOString();
  const users = [
    ["u-platform", "platform", "Platform Administrator", "platform@padimi.local", 1],
    ["u-admin-acme", "admin.acme", "Acme Business Admin", "admin.acme@padimi.local", 0],
    ["u-admin-globex", "admin.globex", "Globex Business Admin", "admin.globex@padimi.local", 0],
    ["u-admin-sterling", "admin.sterling", "Sterling Business Admin", "admin.sterling@padimi.local", 0],
    ["u-emp-acme", "emp.acme", "Acme Employee", "emp.acme@padimi.local", 0],
    ["u-manager-acme", "manager.acme", "Acme Manager", "manager.acme@padimi.local", 0],
    ["u-multi", "multi", "Multi-Org Person", "multi@padimi.local", 0],
  ];
  const insertUser = db.prepare("INSERT OR IGNORE INTO access_users (user_id, display_name, email, is_platform_admin, created_at) VALUES (?, ?, ?, ?, ?)");
  const setCreds = db.prepare("UPDATE access_users SET username = ?, password_salt = ?, password_hash = ? WHERE user_id = ? AND (password_hash IS NULL OR username IS NULL)");
  for (const [id, username, name, email, isAdmin] of users) {
    insertUser.run(id, name, email, isAdmin, now);
    const { salt, hash } = hashPassword(DEMO_PASSWORD);
    setCreds.run(username, salt, hash, id);
  }

  const memberships = [
    ["m-1", "u-admin-acme", "tenant-001", "business_admin"],
    ["m-2", "u-admin-globex", "tenant-002", "business_admin"],
    ["m-3", "u-admin-sterling", "tenant-003", "business_admin"],
    ["m-4", "u-emp-acme", "tenant-001", "employee"],
    ["m-5", "u-manager-acme", "tenant-001", "manager"],
    ["m-6", "u-multi", "tenant-001", "business_admin"],
    ["m-7", "u-multi", "tenant-002", "employee"],
  ];
  const insertMembership = db.prepare("INSERT OR IGNORE INTO access_memberships (membership_id, user_id, tenant_id, role_key, created_at) VALUES (?, ?, ?, ?, ?)");
  for (const m of memberships) insertMembership.run(...m, now);

  const insertPerm = db.prepare("INSERT OR IGNORE INTO role_permissions (role_key, permission_key, allowed) VALUES (?, ?, 1)");
  for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
    for (const perm of perms) insertPerm.run(role, perm);
  }

  const subs = [
    ["sub-1", "tenant-001", "enterprise", "active", 50],
    ["sub-2", "tenant-002", "professional", "active", 25],
    ["sub-3", "tenant-003", "trial", "trialing", 10],
  ];
  const insertSub = db.prepare("INSERT OR IGNORE INTO platform_subscriptions (subscription_id, tenant_id, plan, status, seats, updated_at) VALUES (?, ?, ?, ?, ?, ?)");
  for (const s of subs) insertSub.run(...s, now);
}
seed();

export function registerUser(username, email, password) {
  const cleanUsername = String(username || "").trim().toLowerCase();
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanUsername || !cleanEmail || String(password || "").length < 8) throw new Error("invalid_registration");
  if (db.prepare("SELECT 1 FROM access_users WHERE username = ? OR email = ?").get(cleanUsername, cleanEmail)) throw new Error("user_exists");
  const userId = `u-${Date.now()}-${randomBytes(4).toString("hex")}`;
  const { salt, hash } = hashPassword(password);
  db.prepare("INSERT INTO access_users (user_id, username, display_name, email, is_platform_admin, password_salt, password_hash, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)").run(
    userId, cleanUsername, cleanUsername, cleanEmail, salt, hash, new Date().toISOString());
  return getUser(userId);
}

export function createBusiness(userId, { name, industry = "", description = "" }) {
  const cleanName = String(name || "").trim();
  if (!cleanName) throw new Error("name_required");
  const tenantId = `tenant-${Date.now()}-${randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  db.prepare("INSERT INTO tenants (tenant_id, name, industry, status, created_at) VALUES (?, ?, ?, 'active', ?)").run(tenantId, cleanName, industry, now);
  db.prepare("INSERT INTO access_memberships (membership_id, user_id, tenant_id, role_key, created_at) VALUES (?, ?, ?, 'business_admin', ?)").run(
    `m-${Date.now()}-${randomBytes(3).toString("hex")}`, userId, tenantId, now);
  db.prepare("INSERT INTO business_profiles (tenant_id, description, industry, updated_at) VALUES (?, ?, ?, ?)").run(tenantId, description, industry, now);
  logAdminOperation({ actorUserId: userId, scope: "platform", tenantId, operation: "business.create", target: tenantId });
  return tenantId;
}

export function saveBusinessProfile(userId, tenantId, profile) {
  if (!can(userId, "tenant.organise.manage", tenantId)) throw new Error("forbidden");
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO business_profiles (tenant_id, description, industry, objectives, team_size, tools, recommendation, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(tenant_id) DO UPDATE SET description=excluded.description, industry=excluded.industry,
      objectives=excluded.objectives, team_size=excluded.team_size, tools=excluded.tools, recommendation=excluded.recommendation, updated_at=excluded.updated_at`)
    .run(tenantId, String(profile.description || ""), String(profile.industry || ""), String(profile.objectives || ""),
      String(profile.teamSize || ""), String(profile.tools || ""), String(profile.recommendation || ""), now);
  logAdminOperation({ actorUserId: userId, scope: "tenant", tenantId, operation: "business_profile.save", details: { fields: Object.keys(profile) } });
  return getBusinessProfile(tenantId);
}

export function getBusinessProfile(tenantId) {
  return db.prepare("SELECT * FROM business_profiles WHERE tenant_id = ?").get(tenantId) || null;
}

export function getUser(userId) {
  return db.prepare("SELECT * FROM access_users WHERE user_id = ?").get(userId) || null;
}

export function authenticate(username, password) {
  const user = db.prepare("SELECT * FROM access_users WHERE username = ? OR email = ?").get(username, username);
  if (!user || user.status !== "active") return null;
  if (!verifyPassword(password, user.password_salt, user.password_hash)) return null;
  return user;
}

export const SESSION_IDLE_MS = 15 * 60 * 1000;

export function createSession(userId, hours = 10 * 365 * 24) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = Date.now();
  db.prepare("INSERT INTO auth_sessions (token_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(
    tokenHash, userId, new Date(now).toISOString(), new Date(now).toISOString(), new Date(now + hours * 3600 * 1000).toISOString());
  return token;
}

export function userForToken(token, now = Date.now()) {
  if (!token) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const session = db.prepare("SELECT * FROM auth_sessions WHERE token_hash = ?").get(tokenHash);
  if (!session || new Date(session.expires_at).getTime() < now) return null;
  const lastSeen = new Date(session.last_seen_at || session.created_at).getTime();
  if (now - lastSeen > SESSION_IDLE_MS) {
    destroySession(token);
    return null;
  }
  db.prepare("UPDATE auth_sessions SET last_seen_at = ? WHERE token_hash = ?").run(new Date(now).toISOString(), tokenHash);
  const user = getUser(session.user_id);
  return user && user.status === "active" ? user : null;
}

export function destroySession(token) {
  if (!token) return false;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  return db.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(tokenHash).changes > 0;
}

export function listIdentities() {
  return db.prepare("SELECT user_id, username, display_name, email, is_platform_admin, status FROM access_users ORDER BY is_platform_admin DESC, user_id").all();
}

export function membershipsFor(userId) {
  return db.prepare("SELECT * FROM access_memberships WHERE user_id = ? AND status = 'active' ORDER BY tenant_id").all(userId);
}

export function roleKeysFor(userId, tenantId) {
  return membershipsFor(userId).filter((m) => m.tenant_id === tenantId).map((m) => m.role_key);
}

export function permissionsFor(userId) {
  const user = getUser(userId);
  if (!user || user.status !== "active") return [];
  const keys = new Set();
  if (user.is_platform_admin) {
    for (const p of PLATFORM_PERMISSIONS) keys.add(p);
    for (const p of TENANT_PERMISSIONS) keys.add(p);
    for (const m of membershipsFor(userId)) for (const p of ROLE_PERMISSIONS[m.role_key] || []) keys.add(p);
    return [...keys];
  }
  for (const m of membershipsFor(userId)) {
    for (const p of ROLE_PERMISSIONS[m.role_key] || []) keys.add(p);
  }
  return [...keys];
}

export function accessibleTenants(userId) {
  const user = getUser(userId);
  if (!user || user.status !== "active") return [];
  if (user.is_platform_admin) return db.prepare("SELECT tenant_id, name, industry FROM tenants ORDER BY tenant_id").all();
  return db.prepare(`
    SELECT t.tenant_id, t.name, t.industry
    FROM access_memberships m JOIN tenants t ON t.tenant_id = m.tenant_id
    WHERE m.user_id = ? AND m.status = 'active'
    ORDER BY t.tenant_id
  `).all(userId);
}

export function can(userId, permissionKey, tenantId = null) {
  const user = getUser(userId);
  if (!user || user.status !== "active") return false;
  if (permissionKey.startsWith("platform.")) return Boolean(user.is_platform_admin);
  if (user.is_platform_admin && !tenantId) return false;
  const perms = permissionsFor(userId);
  if (!perms.includes(permissionKey)) return false;
  if (tenantId) {
    return membershipsFor(userId).some((m) => m.tenant_id === tenantId && (ROLE_PERMISSIONS[m.role_key] || []).includes(permissionKey));
  }
  return true;
}

export function roleInTenant(userId, tenantId) {
  const user = getUser(userId);
  if (!user) return null;
  if (user.is_platform_admin) return "platform_admin";
  const roles = roleKeysFor(userId, tenantId);
  return roles.includes("business_admin") ? "business_admin" : roles[0] || null;
}

export function logAdminOperation({ actorUserId, scope, tenantId = null, operation, target = null, result = "success", details = null }) {
  const actor = getUser(actorUserId);
  const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  db.prepare(`
    INSERT INTO admin_operation_log (log_id, actor_user_id, actor_name, scope, tenant_id, operation, target, result, details, occurred_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(logId, actorUserId, actor?.display_name || "unknown", scope, tenantId, operation, target, result, details ? JSON.stringify(details) : null, new Date().toISOString());
  return logId;
}

export function adminLogs(tenantId = null) {
  if (tenantId) return db.prepare("SELECT * FROM admin_operation_log WHERE tenant_id = ? ORDER BY occurred_at DESC").all(tenantId);
  return db.prepare("SELECT * FROM admin_operation_log ORDER BY occurred_at DESC").all();
}

export function setMembershipRole(userId, tenantId, roleKey, actorUserId) {
  if (!ROLE_PERMISSIONS[roleKey]) throw new Error("invalid_role");
  const m = db.prepare("SELECT * FROM access_memberships WHERE user_id = ? AND tenant_id = ?").get(userId, tenantId);
  if (!m) throw new Error("membership_not_found");
  db.prepare("UPDATE access_memberships SET role_key = ? WHERE membership_id = ?").run(roleKey, m.membership_id);
  logAdminOperation({ actorUserId, scope: "tenant", tenantId, operation: "role.change", target: userId, details: { from: m.role_key, to: roleKey } });
  return { userId, tenantId, roleKey };
}

export function setUserPlatformAdmin(userId, enabled, actorUserId) {
  db.prepare("UPDATE access_users SET is_platform_admin = ? WHERE user_id = ?").run(enabled ? 1 : 0, userId);
  logAdminOperation({ actorUserId, scope: "platform", operation: "platform_admin.change", target: userId, details: { enabled } });
  return { userId, isPlatformAdmin: Boolean(enabled) };
}

export function setTenantStatus(tenantId, status, actorUserId) {
  if (!["active", "suspended"].includes(status)) throw new Error("invalid_status");
  db.prepare("UPDATE tenants SET status = ? WHERE tenant_id = ?").run(status, tenantId);
  logAdminOperation({ actorUserId, scope: "platform", tenantId, operation: "organisation.status", target: tenantId, details: { status } });
  return { tenantId, status };
}

export function getDb() { return db; }
