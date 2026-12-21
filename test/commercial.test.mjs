import { test } from "node:test";
import assert from "node:assert/strict";
import {
  registerUser, getUser, authenticate, createBusiness, saveBusinessProfile,
  getBusinessProfile, getDb, logAdminOperation,
} from "../web/api/auth.mjs";

const stamp = Date.now().toString(36);
const username = `testowner-${stamp}`;
const email = `${username}@example.com`;
let userId = null;
let tenantId = null;

function cleanup() {
  const db = getDb();
  if (tenantId) {
    db.prepare("DELETE FROM business_profiles WHERE tenant_id = ?").run(tenantId);
    db.prepare("DELETE FROM access_memberships WHERE tenant_id = ?").run(tenantId);
    db.prepare("DELETE FROM tenants WHERE tenant_id = ?").run(tenantId);
  }
  if (userId) {
    db.prepare("DELETE FROM auth_sessions WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM access_users WHERE user_id = ?").run(userId);
  }
}

test("registration creates a user with hashed credentials", () => {
  const user = registerUser(username, email, "TestPass123!");
  userId = user.user_id;
  assert.equal(user.is_platform_admin, 0);
  assert.ok(getUser(userId).password_hash);
  assert.notEqual(getUser(userId).password_hash, "TestPass123!");
  assert.equal(authenticate(username, "TestPass123!").user_id, userId);
  assert.equal(authenticate(username, "wrong"), null);
});

test("duplicate registration is rejected", () => {
  assert.throws(() => registerUser(username, email, "TestPass123!"), /user_exists/);
  assert.throws(() => registerUser("x", "y", "short"), /invalid_registration/);
});

test("business creation gives the owner business-admin membership and a profile", () => {
  tenantId = createBusiness(userId, { name: "Test Owner Business", industry: "Consulting", description: "Test" });
  const db = getDb();
  const membership = db.prepare("SELECT * FROM access_memberships WHERE user_id = ? AND tenant_id = ?").get(userId, tenantId);
  assert.equal(membership.role_key, "business_admin");
  assert.equal(getBusinessProfile(tenantId).industry, "Consulting");
});

test("business profile save requires tenant permission", () => {
  const saved = saveBusinessProfile(userId, tenantId, { description: "D", industry: "Consulting", objectives: "Grow", teamSize: "1-5", tools: "email", recommendation: "R" });
  assert.equal(saved.objectives, "Grow");
  assert.throws(() => saveBusinessProfile("u-emp-acme", tenantId, { objectives: "hack" }), /forbidden/);
});

test("owner can read own business summary data via scoped queries", () => {
  const db = getDb();
  const rows = db.prepare("SELECT count(*) c FROM access_memberships WHERE user_id = ? AND tenant_id = ?").get(userId, tenantId);
  assert.equal(rows.c, 1);
  logAdminOperation({ actorUserId: userId, scope: "tenant", tenantId, operation: "test.cleanup" });
});

test.after(cleanup);
