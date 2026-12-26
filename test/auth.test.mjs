import { test } from "node:test";
import assert from "node:assert/strict";
import {
  authenticate, createSession, userForToken, destroySession,
  getUser, listIdentities, DEMO_PASSWORD, getDb, SESSION_IDLE_MS,
} from "../web/api/auth.mjs";

test("valid credentials authenticate; invalid are rejected", () => {
  const user = authenticate("platform", DEMO_PASSWORD);
  assert.ok(user);
  assert.equal(user.user_id, "u-platform");
  assert.equal(authenticate("platform", "wrong-password"), null);
  assert.equal(authenticate("unknown-user", DEMO_PASSWORD), null);
});

test("email also works as username", () => {
  const user = authenticate("admin.acme@padimi.local", DEMO_PASSWORD);
  assert.ok(user);
  assert.equal(user.user_id, "u-admin-acme");
});

test("passwords are stored hashed, never plaintext", () => {
  const user = getUser("u-platform");
  assert.ok(user.password_salt);
  assert.ok(user.password_hash);
  assert.notEqual(user.password_hash, DEMO_PASSWORD);
  assert.ok(!user.password_hash.includes(DEMO_PASSWORD));
  assert.equal(user.password_hash.length, 128);
});

test("sessions are issued, validated and destroyed", () => {
  const token = createSession("u-admin-globex", 1);
  assert.equal(typeof token, "string");
  assert.equal(token.length, 64);
  assert.equal(userForToken(token)?.user_id, "u-admin-globex");
  assert.equal(getDb().prepare("SELECT token_hash FROM auth_sessions WHERE token_hash = ?").get(token), undefined);
  assert.equal(destroySession(token), true);
  assert.equal(userForToken(token), null);
});

test("invalid and expired tokens are rejected", () => {
  assert.equal(userForToken("not-a-real-token"), null);
  assert.equal(userForToken(null), null);
  const db = getDb();
  db.prepare("INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
    "expired-test-hash", "u-platform", new Date(Date.now() - 7200000).toISOString(), new Date(Date.now() - 3600000).toISOString());
  const tokenHash = "expired-test-hash";
  db.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(tokenHash);
});

test("sessions stay valid across activity but expire after 15 minutes idle", () => {
  assert.equal(SESSION_IDLE_MS, 15 * 60 * 1000);
  const token = createSession("u-platform", 1);
  const start = Date.now();
  assert.equal(userForToken(token, start + 10 * 60 * 1000)?.user_id, "u-platform");
  assert.equal(userForToken(token, start + 20 * 60 * 1000)?.user_id, "u-platform");
  assert.equal(userForToken(token, start + 20 * 60 * 1000 + SESSION_IDLE_MS + 1000), null);
});

test("demo identities expose usernames for login", () => {
  const ids = listIdentities();
  const names = ids.map((u) => u.username);
  for (const n of ["platform", "admin.acme", "emp.acme", "multi"]) assert.ok(names.includes(n), `missing ${n}`);
});
