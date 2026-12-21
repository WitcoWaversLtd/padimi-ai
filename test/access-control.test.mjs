import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getUser, listIdentities, membershipsFor, permissionsFor, accessibleTenants,
  can, roleInTenant, logAdminOperation, adminLogs, setMembershipRole,
  setUserPlatformAdmin, setTenantStatus, PLATFORM_PERMISSIONS, TENANT_PERMISSIONS, ROLE_PERMISSIONS,
} from "../web/api/auth.mjs";

test("platform admin has all platform and tenant permissions", () => {
  const perms = permissionsFor("u-platform");
  for (const p of [...PLATFORM_PERMISSIONS, ...TENANT_PERMISSIONS]) assert.ok(perms.includes(p), `missing ${p}`);
  assert.equal(can("u-platform", "platform.organisations.manage"), true);
  assert.equal(roleInTenant("u-platform", "tenant-002"), "platform_admin");
});

test("business admin has tenant permissions but no platform permissions", () => {
  const perms = permissionsFor("u-admin-acme");
  assert.ok(perms.includes("tenant.employees.manage"));
  assert.ok(!perms.includes("platform.users.manage"));
  assert.equal(can("u-admin-acme", "platform.users.manage"), false);
  assert.equal(can("u-admin-acme", "tenant.employees.manage", "tenant-001"), true);
  assert.equal(can("u-admin-acme", "tenant.employees.manage", "tenant-002"), false);
});

test("employee access is restricted to assigned permissions", () => {
  const perms = permissionsFor("u-emp-acme");
  assert.ok(perms.includes("tenant.view"));
  assert.ok(perms.includes("tenant.reports.view"));
  assert.ok(!perms.includes("tenant.employees.manage"));
  assert.ok(!perms.includes("tenant.roles.manage"));
  assert.equal(can("u-emp-acme", "tenant.roles.manage", "tenant-001"), false);
});

test("multi-organisation user has different roles per organisation", () => {
  const m = membershipsFor("u-multi");
  assert.equal(m.length, 2);
  assert.equal(roleInTenant("u-multi", "tenant-001"), "business_admin");
  assert.equal(roleInTenant("u-multi", "tenant-002"), "employee");
  assert.equal(can("u-multi", "tenant.roles.manage", "tenant-001"), true);
  assert.equal(can("u-multi", "tenant.roles.manage", "tenant-002"), false);
});

test("tenant isolation: accessible tenants are limited to memberships", () => {
  assert.deepEqual(accessibleTenants("u-admin-acme").map(t => t.tenant_id), ["tenant-001"]);
  assert.deepEqual(accessibleTenants("u-emp-acme").map(t => t.tenant_id), ["tenant-001"]);
  assert.deepEqual(accessibleTenants("u-multi").map(t => t.tenant_id), ["tenant-001", "tenant-002"]);
  assert.equal(accessibleTenants("u-platform").length, 3);
});

test("cross-tenant access is rejected", () => {
  assert.equal(can("u-admin-acme", "tenant.view", "tenant-002"), false);
  assert.equal(can("u-emp-acme", "tenant.view", "tenant-003"), false);
  assert.equal(can("u-admin-globex", "tenant.view", "tenant-001"), false);
});

test("administrative role changes are logged", () => {
  const before = adminLogs("tenant-001").length;
  setMembershipRole("u-multi", "tenant-001", "manager", "u-admin-acme");
  const after = adminLogs("tenant-001");
  assert.equal(after.length, before + 1);
  assert.equal(after[0].operation, "role.change");
  assert.equal(after[0].actor_user_id, "u-admin-acme");
  setMembershipRole("u-multi", "tenant-001", "business_admin", "u-platform");
});

test("role change removes/adds permissions immediately", () => {
  setMembershipRole("u-multi", "tenant-001", "employee", "u-platform");
  assert.equal(can("u-multi", "tenant.roles.manage", "tenant-001"), false);
  setMembershipRole("u-multi", "tenant-001", "business_admin", "u-platform");
  assert.equal(can("u-multi", "tenant.roles.manage", "tenant-001"), true);
});

test("business admin cannot elevate to platform admin", () => {
  assert.equal(can("u-admin-acme", "platform.users.manage"), false);
  assert.equal(PLATFORM_PERMISSIONS.includes("platform.users.manage"), true);
  assert.equal(ROLE_PERMISSIONS.business_admin.includes("platform.users.manage"), false);
});

test("platform admin can toggle platform admin status with audit", () => {
  const before = adminLogs().length;
  setUserPlatformAdmin("u-multi", true, "u-platform");
  assert.equal(getUser("u-multi").is_platform_admin, 1);
  assert.equal(can("u-multi", "platform.users.manage"), true);
  setUserPlatformAdmin("u-multi", false, "u-platform");
  assert.equal(getUser("u-multi").is_platform_admin, 0);
  assert.ok(adminLogs().length >= before + 2);
});

test("organisation suspend/activate is logged and platform-only", () => {
  const before = adminLogs("tenant-001").length;
  setTenantStatus("tenant-001", "suspended", "u-platform");
  setTenantStatus("tenant-001", "active", "u-platform");
  const logs = adminLogs("tenant-001");
  assert.ok(logs.length >= before + 2);
  assert.equal(logs[0].operation, "organisation.status");
  assert.equal(can("u-admin-acme", "platform.organisations.manage"), false);
});

test("unknown/inactive users are denied", () => {
  assert.equal(can("does-not-exist", "tenant.view", "tenant-001"), false);
  assert.equal(getUser("does-not-exist"), null);
  assert.ok(listIdentities().length >= 7);
});
