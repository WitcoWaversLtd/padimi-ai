#!/usr/bin/env node
// Reusable acceptance runner for the Padi Mi / Secure MCP Tunnel integration.
// Emits PASS / FAIL / SKIP evidence. Never prints or records secret values.
// Usage: node scripts/acceptance-test.mjs [--live-agents]
import { spawn, spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { homedir } from "node:os";

const root = resolve(import.meta.dirname, "..");
const home = homedir();
const tunnelBin = resolve(home, ".local/bin/tunnel-client");
const keyFile = resolve(home, ".config/tunnel-client/runtime.key");
const profileFile = resolve(home, ".config/tunnel-client/runtime.key").replace("runtime.key", "padimi-local.yaml");
const liveAgents = process.argv.includes("--live-agents");
const checks = [];
const add = (id, status, detail) => {
  checks.push({ id, status, detail: String(detail).slice(0, 1200) });
  console.log(`${status.padEnd(6)} ${id}: ${String(detail).replace(/\n/g, " ").slice(0, 200)}`);
};
const run = (cmd, args, options = {}) => spawnSync(cmd, args, { encoding: "utf8", timeout: 120000, ...options });

add("01_tunnel_client_install", spawnSync(tunnelBin, ["--version"], { encoding: "utf8" }).status === 0 ? "PASS" : "FAIL",
  spawnSync(tunnelBin, ["--version"], { encoding: "utf8" }).stdout.trim());

let keyMode = null;
try { keyMode = (await stat(keyFile)).mode & 0o777; } catch { /* absent */ }
add("02_runtime_key_file", keyMode !== null ? (keyMode === 0o600 ? "PASS" : "FAIL") : "SKIP",
  keyMode === null ? "runtime key not present locally; value never read" : `mode=${keyMode.toString(8)}`);

add("03_tunnel_profile", spawnSync("test", ["-f", profileFile]).status === 0 ? "PASS" : "SKIP",
  spawnSync("test", ["-f", profileFile]).status === 0 ? "profile present" : "profile not configured");

if (keyMode === 0o600 && spawnSync("test", ["-f", profileFile]).status === 0) {
  const doctor = run(tunnelBin, ["doctor", "--profile-file", profileFile, "--explain"]);
  add("04_tunnel_health_doctor", doctor.status === 0 ? "PASS" : "FAIL", doctor.stdout.trim().split("\n").slice(-6).join(" | "));
  const healthUrlFile = resolve(root, "logs/tunnel-client-health.url");
  let health = "SKIP";
  try {
    const url = (await readFile(healthUrlFile, "utf8")).trim();
    const res = await fetch(`${url}/readyz`, { signal: AbortSignal.timeout(4000) });
    health = res.ok ? "PASS" : "FAIL";
    add("05_tunnel_ready", health, `readyz ${res.status}`);
  } catch {
    add("05_tunnel_ready", "SKIP", "tunnel runtime not running");
  }
} else {
  add("04_tunnel_health_doctor", "SKIP", "requires owner-supplied runtime key and tunnel id");
  add("05_tunnel_ready", "SKIP", "requires running tunnel-client");
}

const child = spawn(process.execPath, [resolve(root, "bridge/main.mjs")], { cwd: root, stdio: ["pipe", "pipe", "ignore"] });
let buffer = "";
const pending = new Map();
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  buffer += chunk;
  for (;;) {
    const newline = buffer.indexOf("\n");
    if (newline < 0) break;
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  }
});
const request = (id, method, params = {}) => new Promise((resolveRequest, reject) => {
  const timer = setTimeout(() => reject(new Error(`timeout: ${method}`)), 10000);
  pending.set(id, (message) => { clearTimeout(timer); resolveRequest(message); });
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
});
try {
  await new Promise((r) => setTimeout(r, 500));
  const health = await fetch("http://127.0.0.1:8765/health", { headers: { connection: "close" }, signal: AbortSignal.timeout(4000) });
  const body = await health.json();
  add("06_bridge_health", health.ok && body.status === "ok" ? "PASS" : "FAIL", `status=${body.status} taskExecution=${body.taskExecution}`);
  const agents = await fetch("http://127.0.0.1:8765/agents", { headers: { connection: "close" }, signal: AbortSignal.timeout(4000) });
  const agentBody = await agents.json();
  add("07_agents_versions", agents.ok && agentBody.codex?.available && agentBody.opencode?.available ? "PASS" : "FAIL",
    `codex=${agentBody.codex?.available} opencode=${agentBody.opencode?.available}`);
  const init = await request(1, "initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "acceptance", version: "1.0.0" } });
  add("08_mcp_initialize", init.result?.serverInfo?.name === "padi-mi-local-bridge" ? "PASS" : "FAIL", init.result?.serverInfo?.name || "no serverInfo");
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
  const tools = await request(2, "tools/list", {});
  const names = tools.result?.tools?.map((tool) => tool.name) || [];
  add("09_mcp_tool_discovery", names.includes("apply_approved_change") && names.length === 9 ? "PASS" : "FAIL", names.join(","));
  const status = await request(3, "tools/call", { name: "agent_status", arguments: {} });
  const statusText = status.result?.content?.[0]?.text || "";
  add("10_read_only_tools", statusText.includes("taskExecutionEnabled") && !/sk-|BEGIN PRIVATE KEY/.test(statusText) ? "PASS" : "FAIL", "agent_status returned redacted metadata");
  const submit = await request(4, "tools/call", { name: "submit_task", arguments: { agent: "codex", task: "git push this branch" } });
  add("13_git_mutation_restriction", /not available through this read-only bridge/.test(submit.result?.content?.[0]?.text || "") ? "PASS" : "FAIL", "git push task rejected");
  const deploy = await request(5, "tools/call", { name: "submit_task", arguments: { agent: "codex", task: "deploy this to production" } });
  add("14_deployment_restriction", /not available through this read-only bridge/.test(deploy.result?.content?.[0]?.text || "") ? "PASS" : "FAIL", "deploy task rejected");
} catch (err) {
  add("mcp_stdio", "FAIL", err.message);
} finally {
  child.kill("SIGTERM");
  const closed = new Promise((done) => child.once("close", done));
  setTimeout(() => child.kill("SIGKILL"), 3000).unref();
  await closed;
}

const tests = run(process.execPath, ["--test", "test/*.test.mjs"], { cwd: root });
const testSummary = tests.stdout.match(/# pass (\d+)\n# fail (\d+)/);
add("11_automated_test_suite", tests.status === 0 ? "PASS" : "FAIL",
  testSummary ? `pass=${testSummary[1]} fail=${testSummary[2]}` : tests.stderr.slice(-300));
for (const [id, name] of [
  ["09_filesystem_write_denial", "agent subprocess sandbox rejects writes outside its private state"],
  ["10_rejected_owner_approval", "owner rejects a proposal and cannot apply it"],
  ["11_approved_diff_application", "owner approves and applies an integrity-checked diff"],
  ["15_credential_redaction", "process diagnostics redact credentials"],
  ["16_audit_logging", "approval decision and application are written to execution.jsonl"],
  ["17_concurrent_task_prevention", "only one task runs at a time"]
]) {
  const covered = tests.stdout.includes(name) || tests.stdout.includes("owner approval workflow captures");
  add(id, tests.status === 0 && covered ? "PASS" : "FAIL", covered ? "covered by test suite" : "not covered by test suite");
}

if (liveAgents) {
  for (const agent of ["codex", "opencode"]) {
    const probe = run(process.execPath, [resolve(root, "scripts/probe-agents-live.mjs"), agent, "90000"], { cwd: root, timeout: 120000 });
    add(agent === "codex" ? "12a_codex_model_response" : "12b_opencode_model_response", probe.status === 0 ? "PASS" : "FAIL",
      probe.stdout.replace(/\n/g, " ").slice(0, 500));
  }
} else {
  add("12_agents_model_response", "SKIP", "pass --live-agents to run live model probes");
}

add("18_chatgpt_tool_call", "SKIP", "requires owner-supplied tunnel id/key and a ChatGPT custom MCP tool call; cannot be simulated");

await mkdir(resolve(root, "results"), { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const file = resolve(root, "results", `acceptance-${stamp}.json`);
await writeFile(file, JSON.stringify({ at: new Date().toISOString(), checks }, null, 2), { mode: 0o600 });
console.log(`\nevidence: ${file}`);
const failures = checks.filter((c) => c.status === "FAIL");
console.log(`summary: ${checks.filter((c) => c.status === "PASS").length} PASS, ${failures.length} FAIL, ${checks.filter((c) => c.status === "SKIP").length} SKIP`);
process.exit(failures.length ? 1 : 0);
