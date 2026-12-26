import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { can, accessibleTenants, PLATFORM_PERMISSIONS, DEMO_PASSWORD } from "../web/api/auth.mjs";

const root = resolve(import.meta.dirname, "..");

test("dual-application Vite configs bind approved ports with strictPort", () => {
  const workspace = readFileSync(resolve(root, "apps/business-workspace/vite.config.js"), "utf8");
  const admin = readFileSync(resolve(root, "apps/admin-centre/vite.config.js"), "utf8");
  assert.match(workspace, /port:\s*2700/);
  assert.match(workspace, /strictPort:\s*true/);
  assert.match(workspace, /http:\/\/127\.0\.0\.1:\$\{API_PORT\}/);
  assert.match(admin, /port:\s*6660/);
  assert.match(admin, /strictPort:\s*true/);
  assert.match(admin, /http:\/\/127\.0\.0\.1:\$\{API_PORT\}/);
  assert.doesNotMatch(workspace + admin, /6600|2300|5173/);
});

test("package scripts expose independent workspace, admin and shared API startup", () => {
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  assert.match(pkg.scripts.api, /web\/api\/server\.mjs/);
  assert.match(pkg.scripts.workspace, /apps\/business-workspace\/vite\.config\.js/);
  assert.match(pkg.scripts.admin, /apps\/admin-centre\/vite\.config\.js/);
  assert.match(pkg.scripts.dev, /apps\/business-workspace\/vite\.config\.js/);
  assert.match(pkg.scripts.dev, /apps\/admin-centre\/vite\.config\.js/);
});

test("frontend entry points separate business and admin applications", () => {
  const business = readFileSync(resolve(root, "apps/business-workspace/src/main.jsx"), "utf8");
  const admin = readFileSync(resolve(root, "apps/admin-centre/src/main.jsx"), "utf8");
  assert.match(business, /<App mode="business" \/>/);
  assert.match(admin, /<App mode="admin" \/>/);
  const app = readFileSync(resolve(root, "web/src/App.jsx"), "utf8");
  assert.match(app, /if \(adminMode\) \{[\s\S]*me\.platform_admin/);
});

test("workspace layout keeps the vertical sidebar and flex shell without pushing main off-screen", () => {
  const css = readFileSync(resolve(root, "apps/business-workspace/src/workspace.css"), "utf8");
  assert.match(css, /\.app\.business-workspace\s*\{\s*display:\s*flex/);
  assert.doesNotMatch(css, /\.business-workspace\s+\.app/);
  assert.match(css, /\.business-workspace\s+\.sidebar[\s\S]*flex-direction:\s*column/);
});

test("shell summary request carries auth outside the session provider", () => {
  const app = readFileSync(resolve(root, "web/src/App.jsx"), "utf8");
  assert.match(app, /function useApi\(path,\s*deps = \[\],\s*explicitSession = null\)/);
  assert.match(app, /const s = contextSession \|\| explicitSession;/);
  assert.match(app, /useApi\(!adminMode && tenantId[\s\S]*?\{ token, tenantId, user \}\)/);
});

test("business administrators cannot acquire platform-admin permissions", () => {
  for (const permission of PLATFORM_PERMISSIONS) {
    assert.equal(can("u-admin-acme", permission, "tenant-001"), false, permission);
  }
  assert.equal(can("u-platform", "platform.organisations.manage"), true);
  assert.equal(can("u-platform", "platform.users.manage"), true);
});

test("tenant isolation restricts business administrators to their own organisations", () => {
  const acme = accessibleTenants("u-admin-acme").map((t) => t.tenant_id);
  const globex = accessibleTenants("u-admin-globex").map((t) => t.tenant_id);
  assert.ok(acme.includes("tenant-001"));
  assert.ok(!acme.includes("tenant-002"));
  assert.ok(globex.includes("tenant-002"));
  assert.ok(!globex.includes("tenant-001"));
  assert.equal(can("u-admin-acme", "tenant.view", "tenant-002"), false);
  assert.equal(can("u-admin-acme", "tenant.organise.manage", "tenant-001"), true);
  assert.equal(can("u-platform", "tenant.organise.manage", "tenant-001"), false);
  assert.equal(can("u-platform", "tenant.settings.manage", "tenant-002"), false);
  assert.equal(can("u-platform", "platform.audit.view"), true);
});

test("platform-user creation is audited", () => {
  const server = readFileSync(resolve(root, "web/api/server.mjs"), "utf8");
  const block = server.slice(server.indexOf('p === "/api/admin/platform-users"'), server.indexOf('p === "/api/admin/platform-users/admin"'));
  assert.match(block, /logAdminOperation\(\{[^}]*operation: "platform_user\.create"/);
});

test("live API enforces platform-admin and tenant boundaries", async (t) => {
  const port = 4107;
  const child = spawn(process.execPath, ["web/api/server.mjs"], {
    cwd: root,
    env: { ...process.env, API_PORT: String(port) },
    stdio: "ignore",
  });
  t.after(() => child.kill("SIGTERM"));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  const login = async (username) => {
    const r = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password: DEMO_PASSWORD }),
    });
    return (await r.json()).token;
  };
  const call = async (path, token, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(`${base}${path}`, { method: options.method || "GET", headers, body: options.body });
    return r.status;
  };
  const biz = await login("admin.acme");
  const plat = await login("platform");
  assert.equal(await call("/api/platform-users", null), 401);
  assert.equal(await call("/api/platform-users", biz), 403);
  assert.equal(await call("/api/platform-users", plat), 200);
  assert.equal(await call("/api/admin/logs", biz), 403);
  const logsResponse = await fetch(`${base}/api/admin/logs`, { headers: { Authorization: `Bearer ${plat}` } });
  assert.equal(logsResponse.status, 200);
  const logs = await logsResponse.json();
  assert.ok(logs.some((entry) => entry.actor_user_id === "u-platform" && entry.operation === "auth.login"));
  const deniedBody = JSON.stringify({ tenant_id: "tenant-002" });
  const jsonHeaders = { "content-type": "application/json" };
  assert.equal(await call("/api/admin/settings", biz, { method: "POST", headers: jsonHeaders, body: deniedBody }), 403);
  assert.equal(await call("/api/admin/settings", plat, { method: "POST", headers: jsonHeaders, body: deniedBody }), 403);
});
