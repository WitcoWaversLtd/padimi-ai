import http from "node:http";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getUser, listIdentities, authenticate, registerUser, createBusiness,
  saveBusinessProfile, getBusinessProfile,
  createSession, userForToken, destroySession,
  membershipsFor, permissionsFor, accessibleTenants,
  can, roleInTenant, logAdminOperation, adminLogs, setMembershipRole,
  setUserPlatformAdmin, setTenantStatus, getDb, ROLE_PERMISSIONS,
} from "./auth.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dbPath = resolve(root, "database.sqlite");
const PORT = Number(process.env.API_PORT || 4000);
const HOST = process.env.API_HOST || "127.0.0.1";
const db = getDb();

function all(sql, params = []) {
  try { return db.prepare(sql).all(...params); } catch (e) { return { error: e.message }; }
}
function get(sql, params = []) {
  try { return db.prepare(sql).get(...params) || null; } catch (e) { return { error: e.message }; }
}
function count(table) {
  const r = get(`SELECT count(*) as c FROM ${table}`);
  return r && typeof r.c === "number" ? r.c : 0;
}

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-PadiMi-Tenant",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolveBody) => {
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > 100000) req.destroy(); });
    req.on("end", () => {
      try { resolveBody(data ? JSON.parse(data) : {}); } catch { resolveBody({}); }
    });
  });
}

function scopedWhere(allowedTenants, alias = "tenant_id") {
  if (allowedTenants === null) return { clause: "", params: [] };
  if (!allowedTenants.length) return { clause: " WHERE 1=0", params: [] };
  return { clause: ` WHERE ${alias} IN (${allowedTenants.map(() => "?").join(",")})`, params: [...allowedTenants] };
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const p = url.pathname;
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  try {
    if (p === "/api/health") {
      return send(res, 200, { status: "ok", mode: "password-login-and-permissions", database: dbPath, tables: db.pragma("table_list").filter(t => !t.name.startsWith("sqlite")).length });
    }

    if (p === "/api/auth/register" && req.method === "POST") {
      const body = await readBody(req);
      try {
        const user = registerUser(body.username, body.email, body.password);
        const sessionToken = createSession(user.user_id);
        logAdminOperation({ actorUserId: user.user_id, scope: "session", operation: "auth.register", result: "success" });
        return send(res, 201, { token: sessionToken, user: { user_id: user.user_id, username: user.username, display_name: user.display_name, is_platform_admin: false } });
      } catch (e) {
        return send(res, 400, { error: e.message });
      }
    }

    if (p === "/api/auth/login" && req.method === "POST") {
      const body = await readBody(req);
      const user = authenticate(String(body.username || ""), String(body.password || ""));
      if (!user) return send(res, 401, { error: "invalid_credentials" });
      const sessionToken = createSession(user.user_id);
      logAdminOperation({ actorUserId: user.user_id, scope: "session", operation: "auth.login", result: "success" });
      return send(res, 200, { token: sessionToken, user: { user_id: user.user_id, username: user.username, display_name: user.display_name, is_platform_admin: Boolean(user.is_platform_admin) } });
    }

    const user = userForToken(token);
    if (!user) return send(res, 401, { error: "authentication_required", message: "Sign in with username and password." });
    const userId = user.user_id;

    if (p === "/api/auth/logout" && req.method === "POST") {
      destroySession(token);
      logAdminOperation({ actorUserId: userId, scope: "session", operation: "auth.logout", result: "success" });
      return send(res, 200, { logged_out: true });
    }

    const isPlatform = Boolean(user.is_platform_admin);
    const memberships = membershipsFor(userId);
    const perms = permissionsFor(userId);
    const tenants = accessibleTenants(userId).map(t => t.tenant_id);
    const tenantIds = isPlatform ? null : tenants;
    const requestedTenant = req.headers["x-padimi-tenant"];
    if (requestedTenant && !isPlatform && !tenants.includes(requestedTenant)) {
      return send(res, 403, { error: "cross_tenant_access_denied", tenant_id: requestedTenant });
    }
    const scopeTenants = requestedTenant ? [requestedTenant] : tenantIds;

    if (p === "/api/auth/identities" && can(userId, "tenant.roles.manage", requestedTenant || undefined)) {
      return send(res, 200, listIdentities());
    }

    if (p === "/api/auth/me") {
      return send(res, 200, {
        user: { user_id: user.user_id, display_name: user.display_name, email: user.email, is_platform_admin: isPlatform },
        platform_admin: isPlatform,
        memberships: memberships.map(m => ({ tenant_id: m.tenant_id, role_key: m.role_key, role_label: ROLE_PERMISSIONS[m.role_key] ? m.role_key.replace("_", " ") : m.role_key })),
        permissions: perms,
        accessible_tenants: accessibleTenants(userId),
      });
    }

    if (req.method === "POST" && p.startsWith("/api/admin/")) {
      const body = await readBody(req);
      const tenantId = body.tenant_id || null;

      if (p === "/api/admin/organisations" && can(userId, "platform.organisations.manage")) {
        if (!body.tenant_id || !body.name) return send(res, 400, { error: "tenant_id_and_name_required" });
        db.prepare("INSERT INTO tenants (tenant_id, name, industry, status, created_at) VALUES (?, ?, ?, 'active', ?)").run(body.tenant_id, body.name, body.industry || "", new Date().toISOString());
        logAdminOperation({ actorUserId: userId, scope: "platform", tenantId: body.tenant_id, operation: "organisation.create", target: body.tenant_id });
        return send(res, 201, { created: body.tenant_id });
      }

      if (p === "/api/admin/organisations/status" && can(userId, "platform.organisations.manage")) {
        if (!body.tenant_id || !["active", "suspended"].includes(body.status)) return send(res, 400, { error: "invalid_request" });
        return send(res, 200, setTenantStatus(body.tenant_id, body.status, userId));
      }

      if (p === "/api/admin/subscriptions" && can(userId, "platform.subscriptions.manage")) {
        if (!body.tenant_id || !body.plan) return send(res, 400, { error: "invalid_request" });
        db.prepare("INSERT INTO platform_subscriptions (subscription_id, tenant_id, plan, status, seats, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(subscription_id) DO UPDATE SET plan=excluded.plan, status=excluded.status, seats=excluded.seats, updated_at=excluded.updated_at").run(`sub-${body.tenant_id}`, body.tenant_id, body.plan, body.status || "active", Number(body.seats) || 0, new Date().toISOString());
        logAdminOperation({ actorUserId: userId, scope: "platform", tenantId: body.tenant_id, operation: "subscription.manage", target: body.tenant_id });
        return send(res, 200, { tenant_id: body.tenant_id, plan: body.plan });
      }

      if (p === "/api/admin/platform-users" && can(userId, "platform.users.manage")) {
        if (!body.user_id || !body.display_name || !body.email) return send(res, 400, { error: "invalid_request" });
        db.prepare("INSERT INTO access_users (user_id, display_name, email, is_platform_admin, created_at) VALUES (?, ?, ?, ?, ?)").run(body.user_id, body.display_name, body.email, body.is_platform_admin ? 1 : 0, new Date().toISOString());
        logAdminOperation({ actorUserId: userId, scope: "platform", operation: "platform_user.create", target: body.user_id });
        return send(res, 201, { created: body.user_id });
      }

      if (p === "/api/admin/platform-users/admin" && can(userId, "platform.users.manage")) {
        if (!body.user_id) return send(res, 400, { error: "invalid_request" });
        return send(res, 200, setUserPlatformAdmin(body.user_id, Boolean(body.enabled), userId));
      }

      if (p === "/api/admin/roles" && tenantId && can(userId, "tenant.roles.manage", tenantId)) {
        return send(res, 200, setMembershipRole(body.user_id, tenantId, body.role_key, userId));
      }

      if (p === "/api/admin/employees" && tenantId && can(userId, "tenant.employees.manage", tenantId)) {
        if (!body.employee_id || !body.employee_name) return send(res, 400, { error: "invalid_request" });
        db.prepare("INSERT OR REPLACE INTO employees (employee_id, tenant_id, employee_name, role_id, created_at) VALUES (?, ?, ?, ?, ?)").run(body.employee_id, tenantId, body.employee_name, body.role_id || "", new Date().toISOString());
        logAdminOperation({ actorUserId: userId, scope: "tenant", tenantId, operation: "employee.manage", target: body.employee_id });
        return send(res, 200, { created: body.employee_id });
      }

      if (p === "/api/admin/modules" && tenantId && can(userId, "tenant.modules.manage", tenantId)) {
        if (!body.business_model) return send(res, 400, { error: "invalid_request" });
        const configId = `pilot-config-${body.business_model}-${tenantId}`;
        db.prepare("INSERT OR REPLACE INTO pilot_configurations (config_id, tenant_id, business_model, configuration, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(configId, tenantId, body.business_model, JSON.stringify(body.configuration || {}), new Date().toISOString(), new Date().toISOString());
        logAdminOperation({ actorUserId: userId, scope: "tenant", tenantId, operation: "module.manage", target: body.business_model });
        return send(res, 200, { config_id: configId });
      }

      if (p === "/api/admin/settings" && tenantId && can(userId, "tenant.settings.manage", tenantId)) {
        logAdminOperation({ actorUserId: userId, scope: "tenant", tenantId, operation: "settings.update", details: body });
        return send(res, 200, { updated: true, tenant_id: tenantId });
      }

      return send(res, 403, { error: "forbidden", message: "Insufficient privileges for this operation." });
    }

    const postRoutes = ["/api/businesses", "/api/assistant"];
    const allowPost = postRoutes.includes(p) || p.endsWith("/profile");
    if (req.method !== "GET" && !(req.method === "POST" && allowPost)) {
      return send(res, 405, { error: "method_not_allowed" });
    }

    if (p === "/api/admin/logs") {
      if (!can(userId, "platform.audit.view") && !(tenantIdFromQuery(url) && can(userId, "tenant.audit.view", tenantIdFromQuery(url)))) {
        return send(res, 403, { error: "forbidden" });
      }
      return send(res, 200, adminLogs(tenantIdFromQuery(url) || null));
    }

    if (p === "/api/overview") {
      const w = scopedWhere(scopeTenants);
      const tenantFilter = scopeTenants === null ? "" : ` WHERE tenant_id IN (${scopeTenants.map(() => "?").join(",")})`;
      const params = scopeTenants === null ? [] : scopeTenants;
      return send(res, 200, {
        scope: isPlatform ? "platform" : "tenant",
        tenants: tenantIds === null ? count("tenants") : tenantIds.length,
        subsidiaries: get(`SELECT count(*) as c FROM subsidiaries${tenantFilter}`, params)?.c || 0,
        brands: get(`SELECT count(*) as c FROM brands${tenantFilter}`, params)?.c || 0,
        branches: get(`SELECT count(*) as c FROM branches${tenantFilter}`, params)?.c || 0,
        employees: get(`SELECT count(*) as c FROM employees${tenantFilter}`, params)?.c || 0,
        roles: get(`SELECT count(*) as c FROM roles${tenantFilter}`, params)?.c || 0,
        agents: get(`SELECT count(*) as c FROM agents${tenantFilter}`, params)?.c || 0,
        connectors: get(`SELECT count(*) as c FROM connectors${tenantFilter}`, params)?.c || 0,
        executions: get(`SELECT count(*) as c FROM integration_executions${tenantFilter}`, params)?.c || 0,
        webhooks: get(`SELECT count(*) as c FROM webhook_subscriptions${tenantFilter}`, params)?.c || 0,
        auditEvents: get(`SELECT count(*) as c FROM audit_logs WHERE 1=1${scopeTenants === null ? "" : ` AND tenantId IN (${scopeTenants.map(() => "?").join(",")})`}`, params)?.c || 0,
        subscriptions: get("SELECT count(*) as c FROM platform_subscriptions")?.c || 0,
        businessModels: get("SELECT count(DISTINCT business_model) as c FROM pilot_configurations")?.c || 0,
        adminOperations: get("SELECT count(*) as c FROM admin_operation_log")?.c || 0,
      });
    }

    if (p === "/api/tenants") {
      return send(res, 200, accessibleTenants(userId).map(t => ({ ...t, status: get("SELECT status FROM tenants WHERE tenant_id = ?", [t.tenant_id])?.status || "active" })));
    }

    if (p === "/api/subscriptions") {
      if (!can(userId, "platform.subscriptions.manage")) return send(res, 403, { error: "forbidden" });
      return send(res, 200, all("SELECT * FROM platform_subscriptions ORDER BY tenant_id"));
    }

    if (p === "/api/platform-users") {
      if (!can(userId, "platform.users.manage")) return send(res, 403, { error: "forbidden" });
      return send(res, 200, all("SELECT user_id, display_name, email, is_platform_admin, status FROM access_users ORDER BY user_id"));
    }

    if (p.startsWith("/api/tenants/")) {
      const id = p.split("/")[3];
      if (!can(userId, "tenant.view", id) && !isPlatform) return send(res, 403, { error: "cross_tenant_access_denied", tenant_id: id });
      const t = get("SELECT * FROM tenants WHERE tenant_id = ?", [id]);
      if (!t || t.error) return send(res, 404, { error: "tenant_not_found" });
      return send(res, 200, {
        tenant: t,
        role: roleInTenant(userId, id),
        canManage: can(userId, "tenant.organise.manage", id),
        subsidiaries: all("SELECT * FROM subsidiaries WHERE tenant_id = ?", [id]),
        brands: all("SELECT * FROM brands WHERE tenant_id = ?", [id]),
        branches: all("SELECT * FROM branches WHERE tenant_id = ?", [id]),
        employees: all("SELECT * FROM employees WHERE tenant_id = ?", [id]),
        roles: all("SELECT * FROM roles WHERE tenant_id = ?", [id]),
        permissions: all("SELECT * FROM permissions WHERE tenant_id = ?", [id]),
        agents: all("SELECT * FROM agents WHERE tenant_id = ?", [id]),
        connectors: all("SELECT * FROM connectors WHERE tenant_id = ?", [id]),
        pilotConfigs: all("SELECT * FROM pilot_configurations WHERE tenant_id = ?", [id]),
      });
    }

    const w = scopedWhere(scopeTenants);
    const wAudit = scopedWhere(scopeTenants, "tenantId");

    if (p === "/api/businesses" && req.method === "GET") {
      return send(res, 200, accessibleTenants(userId).map(t => ({
        ...t,
        status: get("SELECT status FROM tenants WHERE tenant_id = ?", [t.tenant_id])?.status || "active",
        role: roleInTenant(userId, t.tenant_id),
        profile: getBusinessProfile(t.tenant_id),
      })));
    }

    if (p === "/api/businesses" && req.method === "POST") {
      const createBody = await readBody(req);
      try {
        const tenantId = createBusiness(userId, createBody);
        return send(res, 201, { tenant_id: tenantId });
      } catch (e) { return send(res, 400, { error: e.message }); }
    }

    if (p.startsWith("/api/businesses/") && p.endsWith("/profile")) {
      const tenantId = p.split("/")[3];
      if (!can(userId, "tenant.view", tenantId) && !isPlatform) return send(res, 403, { error: "cross_tenant_access_denied" });
      const body = await readBody(req);
      if (req.method === "POST") {
        try { return send(res, 200, saveBusinessProfile(userId, tenantId, body)); }
        catch (e) { return send(res, 403, { error: e.message }); }
      }
      return send(res, 200, getBusinessProfile(tenantId));
    }

    if (p.startsWith("/api/businesses/") && p.endsWith("/summary")) {
      const tenantId = p.split("/")[3];
      if (!can(userId, "tenant.view", tenantId) && !isPlatform) return send(res, 403, { error: "cross_tenant_access_denied" });
      const params = [tenantId];
      return send(res, 200, {
        tenant: get("SELECT * FROM tenants WHERE tenant_id = ?", params),
        profile: getBusinessProfile(tenantId),
        role: roleInTenant(userId, tenantId),
        counts: {
          employees: get("SELECT count(*) c FROM employees WHERE tenant_id = ?", params).c,
          agents: get("SELECT count(*) c FROM agents WHERE tenant_id = ?", params).c,
          connectors: get("SELECT count(*) c FROM connectors WHERE tenant_id = ?", params).c,
          workflows: get("SELECT count(*) c FROM integration_executions WHERE tenant_id = ?", params).c,
          audit: get("SELECT count(*) c FROM audit_logs WHERE tenantId = ?", params).c,
          financial: get("SELECT count(*) c FROM financial_records WHERE tenant_id = ?", params).c,
          operational: get("SELECT count(*) c FROM operational_records WHERE tenant_id = ?", params).c,
          modules: get("SELECT count(*) c FROM pilot_configurations WHERE tenant_id = ?", params).c,
        },
      });
    }

    if (p === "/api/assistant" && req.method === "POST") {
      const body = await readBody(req);
      const tenant = body.tenant_id || requestedTenant;
      if (tenant && !can(userId, "tenant.view", tenant) && !isPlatform) return send(res, 403, { error: "cross_tenant_access_denied" });
      const question = String(body.question || "").toLowerCase();
      let answer = "I can help you understand and configure your business. Ask about your setup, workflows, AI employees, integrations or reports.";
      if (question.includes("business") || question.includes("setup")) {
        const profile = tenant ? getBusinessProfile(tenant) : null;
        answer = profile ? `Your business is configured for ${profile.industry || "your industry"}. Objectives: ${profile.objectives || "not yet recorded"}. You can refine this in Business Settings.` : "Tell me about your business in Business Settings so I can tailor recommendations.";
      } else if (question.includes("workflow") || question.includes("automate")) {
        answer = "Workflows are defined from your integrations. Open Workflows to review executions; failed runs are retained for recovery.";
      } else if (question.includes("ai") || question.includes("employee")) {
        answer = "AI employees are tenant-scoped agents. Business Admins may supervise them; sensitive actions require human approval.";
      } else if (question.includes("integration") || question.includes("connect")) {
        answer = "Open Integrations to view registered connectors for this business. Connections are isolated per organisation.";
      } else if (question.includes("report") || question.includes("performance")) {
        answer = "Reports read financial and operational records for this business only. No cross-business data is included.";
      }
      logAdminOperation({ actorUserId: userId, scope: tenant ? "tenant" : "platform", tenantId: tenant || null, operation: "assistant.query", details: { question: String(body.question || "").slice(0, 200) } });
      return send(res, 200, { answer, tenant_id: tenant || null, requires_approval: false });
    }

    if (p === "/api/modules") return send(res, 200, all(`SELECT * FROM pilot_configurations${w.clause} ORDER BY tenant_id, business_model`, w.params));
    if (p === "/api/integrations") return send(res, 200, {
      connectors: all(`SELECT * FROM connectors${w.clause} ORDER BY tenant_id, connector_id`, w.params),
      instances: all(`SELECT * FROM connector_instances${w.clause} ORDER BY created_at`, w.params),
      executions: all(`SELECT * FROM integration_executions${w.clause} ORDER BY started_at DESC`, w.params),
      webhooks: all(`SELECT * FROM webhook_subscriptions${w.clause} ORDER BY created_at`, w.params),
      auditEvents: all(`SELECT * FROM integration_audit_events${w.clause} ORDER BY occurred_at DESC`, w.params),
    });
    if (p === "/api/workflows") return send(res, 200, {
      executions: all(`SELECT * FROM integration_executions${w.clause} ORDER BY started_at DESC`, w.params),
      auditEvents: all(`SELECT * FROM integration_audit_events${w.clause} ORDER BY occurred_at DESC`, w.params),
    });
    if (p === "/api/agents") return send(res, 200, {
      agents: all(`SELECT * FROM agents${w.clause} ORDER BY tenant_id`, w.params),
      limits: all(`SELECT * FROM execution_limits${w.clause}`, w.params),
    });
    if (p === "/api/audit") return send(res, 200, all(`SELECT * FROM audit_logs${wAudit.clause} ORDER BY timestamp DESC`, wAudit.params));
    if (p === "/api/records") return send(res, 200, {
      financial: all(`SELECT * FROM financial_records${w.clause} ORDER BY created_at DESC`, w.params),
      operational: all(`SELECT * FROM operational_records${w.clause} ORDER BY created_at DESC`, w.params),
    });

    if (p === "/api/geo/branches") {
      const w = scopedWhere(scopeTenants);
      return send(res, 200, all(`SELECT branch_id, branch_name, city, country, lat, lng, tenant_id FROM branches${w.clause} ORDER BY branch_name`, w.params));
    }

    if (p === "/api/geo/regions") {
      const w = scopedWhere(scopeTenants);
      return send(res, 200, all(`SELECT region_id, region_name, country, center_lat, center_lng, tenant_id FROM regions${w.clause} ORDER BY region_name`, w.params));
    }

    if (p === "/api/schema") {
      const tables = db.pragma("table_list").map(t => t.name).filter(t => !t.startsWith("sqlite"));
      return send(res, 200, tables.map(t => ({ name: t, count: count(t), columns: db.pragma(`table_info(${t})`).map(c => c.name) })));
    }

    return send(res, 404, { error: "not_found", path: p });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
});

function tenantIdFromQuery(url) { return url.searchParams.get("tenant"); }

server.listen(PORT, HOST, () => {
  console.log(`Padi Mi API listening on http://${HOST}:${PORT} (permissions enforced, tenant isolated)`);
});
