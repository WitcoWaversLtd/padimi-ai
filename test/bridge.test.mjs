import assert from "node:assert/strict";
import { after, test } from "node:test";
import { spawn } from "node:child_process";
import { mkdtemp, rm, mkdir, readFile, writeFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { AgentManager, JsonlPeer, agentLaunch, agentWritePath, createReadOnlyProfile, deniedAgentRequest, redact, sanitizeDiagnostic } from "../bridge/agent-manager.mjs";
import { createMcpServer } from "../bridge/main.mjs";
import { createHealthServer } from "../bridge/server.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
let scratch;
after(async () => {
  if (scratch) await rm(scratch, { recursive: true, force: true });
});

test("MCP initialization exposes the expected bridge tools", async () => {
  scratch = await mkdtemp(resolve(root, ".test-"));
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", runner: async () => "done" });
  const server = createMcpServer(manager);
  const client = new Client({ name: "bridge-test", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const listed = await client.listTools();
  assert.deepEqual(listed.tools.map((tool) => tool.name).sort(), ["agent_status", "apply_approved_change", "approve_task", "decide_change", "propose_change", "review_change", "submit_task", "task_result", "task_status"]);
  await client.close();
  await server.close();
  await clientTransport.close();
  await serverTransport.close();
});

test("stdio entrypoint completes MCP initialize and tools/list", async () => {
  const child = spawn(process.execPath, [resolve(root, "bridge/main.mjs")], { cwd: root, stdio: ["pipe", "pipe", "ignore"] });
  let buffer = "";
  const pending = new Map();
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    for (;;) {
      const newline = buffer.indexOf("\n");
      if (newline < 0) break;
      const line = buffer.slice(0, newline).trim(); buffer = buffer.slice(newline + 1);
      if (!line) continue;
      const message = JSON.parse(line);
      if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
    }
  });
  const request = (id, method, params) => new Promise((resolvePromise, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`MCP ${method} timed out`)); }, 5000);
    pending.set(id, (message) => { clearTimeout(timer); resolvePromise(message); });
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  });
  try {
    const init = await request(1, "initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "stdio-test", version: "1.0.0" } });
    assert.equal(init.result.serverInfo.name, "padi-mi-local-bridge");
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
    const tools = await request(2, "tools/list", {});
    assert.equal(tools.result.tools.length, 15);
    assert.ok(tools.result.tools.some((tool) => tool.name === "programme_status"));
    const status = await request(3, "tools/call", { name: "agent_status", arguments: {} });
    const statusText = status.result.content[0].text;
    assert.match(statusText, /"taskExecutionEnabled": true/);
    assert.doesNotMatch(statusText, /CODEX_HOME|CLIENT_SECRET|\/Users\/mac\/\.codex/);
    const submit = await request(4, "tools/call", { name: "submit_task", arguments: { agent: "codex", task: "Read the bridge overview." } });
    assert.doesNotMatch(submit.result.content[0].text, /disabled/);
  } finally {
    child.kill("SIGTERM");
    await new Promise((resolvePromise) => child.once("close", resolvePromise));
  }
});

test("existing loopback health endpoint remains available", async () => {
  const health = createHealthServer({ projectPath: "/Users/mac/Projects/padimi-ai" });
  await new Promise((resolvePromise) => health.listen(0, "127.0.0.1", resolvePromise));
  try {
    const response = await fetch("http://127.0.0.1:" + health.address().port + "/health", { headers: { connection: "close" } });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, "ok");
    assert.equal(body.fileWrites, false);
    assert.equal(body.taskExecution, false);
  } finally { await new Promise((resolvePromise) => health.close(resolvePromise)); }
});

test("agent JSONL requests receive correlated responses", async () => {
  const fixture = resolve(root, "test/fixtures/mock-agent.mjs");
  const peer = new JsonlPeer(process.execPath, [fixture], root, () => {});
  try {
    const result = await peer.request("initialize", { probe: true }, 2000);
    assert.deepEqual(result, { method: "initialize", accepted: true });
  } finally { await peer.close(); }
});

test("Codex App Server JSONL variant without jsonrpc field is supported", async () => {
  const fixture = resolve(root, "test/fixtures/mock-agent.mjs");
  const peer = new JsonlPeer(process.execPath, [fixture], root, () => {}, { codexWire: true });
  try {
    assert.deepEqual(await peer.request("initialize", {}, 2000), { method: "initialize", accepted: true });
  } finally { await peer.close(); }
});

test("agent subprocess sandbox rejects writes outside its private state", async () => {
  scratch = await mkdtemp(resolve(root, ".test-"));
  const fixture = resolve(scratch, "fixture");
  await mkdir(fixture);
  const keep = resolve(fixture, "keep.txt");
  const forbidden = resolve(fixture, "forbidden.txt");
  await writeFile(keep, "unchanged");
  const { profilePath, stateDir } = await createReadOnlyProfile(scratch, "probe");
  const attempt = spawn("/usr/bin/sandbox-exec", ["-f", profilePath, "/usr/bin/touch", forbidden], { cwd: fixture, stdio: "ignore", env: { PATH: process.env.PATH, TMPDIR: stateDir } });
  const code = await new Promise((resolveCode) => attempt.once("close", resolveCode));
  let created = true;
  try { await access(forbidden); } catch { created = false; }
  assert.notEqual(code, 0);
  assert.equal(created, false);
  assert.equal(await readFile(keep, "utf8"), "unchanged");
});

test("Codex and ACP write approval requests are explicitly denied", () => {
  assert.deepEqual(deniedAgentRequest("fileChange/requestApproval", {}), { decision: "decline" });
  assert.deepEqual(deniedAgentRequest("applyPatch/requestApproval", {}), { decision: "decline" });
  assert.deepEqual(deniedAgentRequest("session/request_permission", { options: [
    { optionId: "allow_once", name: "Allow once", kind: "allow_once" },
    { optionId: "reject_once", name: "Reject once", kind: "reject_once" }
  ] }), { outcome: { outcome: "selected", optionId: "reject_once" } });
  assert.equal(deniedAgentRequest("fs/write_text_file", {}), null);
});

test("process diagnostics redact credentials and local identity paths", () => {
  const safe = sanitizeDiagnostic("Error: token=secret-value at /Users/mac/.local/private-file owned by person@example.com");
  assert.doesNotMatch(safe, /secret-value|\/Users\/mac|person@example\.com/);
  assert.match(safe, /REDACTED/);
  assert.match(safe, /<local-path>/);
  assert.match(safe, /<email>/);
});

test("MCP tools support status, submission, monitoring and redacted results", async () => {
  scratch = scratch || await mkdtemp(resolve(root, ".test-"));
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: true }, runner: async () => "apiKey: sk-12345678901234567890 private_setting=true" });
  const server = createMcpServer(manager);
  const client = new Client({ name: "bridge-acceptance", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const call = async (name, args = {}) => client.callTool({ name, arguments: args });
  try {
    const status = await call("agent_status");
    assert.equal(status.isError, undefined);
    assert.doesNotMatch(status.content[0].text, /CODEX_HOME|CLIENT_SECRET|private_setting/);
    const submitted = JSON.parse((await call("submit_task", { agent: "codex", task: "Return a redaction probe." })).content[0].text);
    assert.equal(submitted.state, "pending_approval");
    assert.equal(manager.status(submitted.id).state, "pending_approval");
    await call("approve_task", { taskId: submitted.id });
    for (let i = 0; i < 20 && manager.status(submitted.id).state === "running"; i++) await new Promise((r) => setTimeout(r, 10));
    const result = await call("task_result", { taskId: submitted.id });
    assert.doesNotMatch(result.content[0].text, /sk-12345678901234567890|private_setting=true/);
    assert.match(result.content[0].text, /REDACTED/);
    const activity = await readFile(resolve(scratch, "logs", "execution.jsonl"), "utf8");
    assert.match(activity, /submitted; awaiting explicit approval/);
    assert.match(activity, /approved by explicit tool call/);
    assert.match(activity, /agent completed/);
    assert.doesNotMatch(activity, /Return a redaction probe/);
  } finally {
    await client.close();
    await server.close();
    await clientTransport.close();
    await serverTransport.close();
  }
});

test("tasks cannot start until explicit approval and only one task runs at once", async () => {
  scratch = scratch || await mkdtemp(resolve(root, ".test-"));
  let release;
  let starts = 0;
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: true }, runner: () => {
    starts += 1;
    return new Promise((resolvePromise) => { release = resolvePromise; });
  } });
  await assert.rejects(manager.submit({ agent: "codex", task: "git push this branch" }), /not available through this read-only bridge/);
  const task = await manager.submit({ agent: "codex", task: "Inspect the tenancy implementation and report risks." });
  assert.equal(task.state, "pending_approval");
  assert.equal(starts, 0);
  await assert.rejects(manager.approve("unknown"), /unknown task/);
  assert.equal((await manager.approve(task.id)).state, "running");
  assert.equal(starts, 1);
  const next = await manager.submit({ agent: "opencode", task: "Read the test suite." });
  await assert.rejects(manager.approve(next.id), /only one task/);
  release("analysis complete");
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 30));
  assert.equal(manager.results(task.id).result, "analysis complete");
  assert.equal(manager.status(next.id).state, "pending_approval");
});

test("agent failures are reported and secrets are redacted", async () => {
  scratch = scratch || await mkdtemp(resolve(root, ".test-"));
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: true }, runner: async () => { throw new Error("request failed with access_token=abc123secret"); } });
  const task = await manager.submit({ agent: "opencode", task: "Inspect API structure." });
  await manager.approve(task.id);
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 30));
  assert.equal(manager.status(task.id).state, "failed");
  assert.match(manager.status(task.id).error, /REDACTED/);
  assert.equal(redact("Authorization: Bearer top-secret-token"), "Authorization: Bearer [REDACTED]");
  await assert.rejects(manager.submit({ agent: "codex", task: "Use api_key=do-not-send-this" }), /appears to contain a credential/);
});

test("interrupted tasks are not resumed after bridge restart", async () => {
  scratch = scratch || await mkdtemp(resolve(root, ".test-"));
  const before = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: false }, runner: async () => "unused" });
  const task = await before.submit({ agent: "codex", task: "Read-only inspection." });
  const afterRestart = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: false }, runner: async () => "unused" });
  await afterRestart.restore();
  assert.equal(afterRestart.status(task.id).state, "interrupted");
  assert.match(afterRestart.status(task.id).error, /resubmit/);
});

test("Codex gets no OS-level write path while OpenCode keeps the implementation path", async () => {
  assert.equal(agentWritePath("codex", "/Users/mac/Projects/padimi-ai"), null);
  assert.equal(agentWritePath("opencode", "/Users/mac/Projects/padimi-ai"), "/Users/mac/Projects/padimi-ai");
  scratch = await mkdtemp(resolve(root, ".test-"));
  const target = resolve(scratch, "target");
  await mkdir(target);
  for (const [agent, expected] of [["codex", false], ["opencode", true]]) {
    const probe = resolve(target, `${agent}.txt`);
    const { profilePath } = await createReadOnlyProfile(scratch, agent, agentWritePath(agent, target));
    const child = spawn("/usr/bin/sandbox-exec", ["-f", profilePath, "/usr/bin/touch", probe], { stdio: "ignore" });
    await new Promise((resolveCode) => child.once("close", resolveCode));
    let created = true;
    try { await access(probe); } catch { created = false; }
    assert.equal(created, expected, `${agent} OS-level write access to implementation path`);
  }
});

test("restore marks a running task interrupted with the running-state message", async () => {
  scratch = await mkdtemp(resolve(root, ".test-"));
  const id = "11111111-2222-3333-4444-555555555555";
  await mkdir(resolve(scratch, "tasks"), { recursive: true });
  await writeFile(resolve(scratch, "tasks", `${id}.json`), JSON.stringify({ id, agent: "codex", state: "running", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), task: "Long running audit." }));
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: false }, runner: async () => "unused" });
  await manager.restore();
  assert.equal(manager.status(id).state, "interrupted");
  assert.match(manager.status(id).error, /while task was running/);
});

test("completed task chain hands off to the next agent automatically", async () => {
  scratch = await mkdtemp(resolve(root, ".test-"));
  const seen = [];
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: true }, runner: async (job) => {
    seen.push(job.agent);
    return job.agent === "codex" ? "DEFECT: missing tenant check" : `correction for: ${job.task}`;
  } });
  const job = await manager.submit({ agent: "codex", task: "Audit tenancy.", chain: [{ agent: "opencode", task: "Correct these findings: {{result}}" }] });
  await manager.approve(job.id);
  let child;
  for (let i = 0; i < 300 && !child; i++) {
    await new Promise((r) => setTimeout(r, 10));
    child = manager.list().find((j) => j.id !== job.id);
  }
  assert.ok(child, "chained child task was created");
  assert.equal(child.origin, "chain");
  assert.equal(child.parentId, job.id);
  for (let i = 0; i < 300 && manager.status(child.id).state !== "completed"; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(manager.status(child.id).state, "completed");
  assert.deepEqual(seen, ["codex", "opencode"]);
  assert.match(manager.results(child.id).result, /missing tenant check/);
});

test("chain steps are validated like ordinary tasks", async () => {
  scratch = await mkdtemp(resolve(root, ".test-"));
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: true }, runner: async () => "unused" });
  await assert.rejects(manager.submit({ agent: "codex", task: "Audit.", chain: [{ agent: "opencode", task: "git push this branch" }] }), /not available through this read-only bridge/);
  await assert.rejects(manager.submit({ agent: "codex", task: "Audit.", chain: [{ agent: "opencode", task: "Use api_key=do-not-send" }] }), /appears to contain a credential/);
  await assert.rejects(manager.submit({ agent: "codex", task: "Audit.", chain: Array.from({ length: 4 }, () => ({ agent: "opencode", task: "Read." })) }), /at most 3 steps/);
});

test("a bridge restart does not auto-resume a chain", async () => {
  scratch = await mkdtemp(resolve(root, ".test-"));
  const id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  await mkdir(resolve(scratch, "tasks"), { recursive: true });
  await writeFile(resolve(scratch, "tasks", `${id}.json`), JSON.stringify({ id, agent: "codex", state: "completed", task: "Audit.", result: "DEFECT", chain: [{ agent: "opencode", task: "Correct: {{result}}" }], origin: "manual", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
  const manager = new AgentManager({ root: scratch, projectPath: "/Users/mac/Projects/padimi-ai", enabledAgents: { codex: true, opencode: true }, runner: async () => "should not run" });
  await manager.restore();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(manager.list().length, 1);
  assert.equal(manager.status(id).state, "completed");
});

test("Codex launches with its native sandbox while OpenCode uses the bridge sandbox", () => {
  const codex = agentLaunch("codex", "/tmp/x.sb", ["app-server"]);
  assert.equal(codex.command, "/Users/mac/.codex/packages/standalone/current/codex");
  assert.deepEqual(codex.args, ["app-server"]);
  const opencode = agentLaunch("opencode", "/tmp/x.sb", ["acp"]);
  assert.equal(opencode.command, "/usr/bin/sandbox-exec");
  assert.deepEqual(opencode.args, ["-f", "/tmp/x.sb", "/Users/mac/.opencode/bin/opencode", "acp"]);
});
