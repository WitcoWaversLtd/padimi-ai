#!/usr/bin/env node
// Protocol-level debug for one agent using the bridge's exact sandbox/env.
// Logs sanitized protocol events to ./logs/<agent>-protocol-debug.jsonl.
import { appendFile, mkdir, copyFile, chmod, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { JsonlPeer, createReadOnlyProfile, sanitizeDiagnostic } from "../bridge/agent-manager.mjs";
import { AGENTS } from "../bridge/server.mjs";

const root = resolve(import.meta.dirname, "..");
const agent = process.argv[2] || "codex";
const flags = new Set(process.argv.slice(3));
const isCodex = agent === "codex";
const useSandbox = !flags.has("--no-sandbox");
const realHome = flags.has("--real-home");
const fullEnv = flags.has("--full-env");
const stamp = Date.now();
const stateDir = resolve(root, ".agent-state", `debug-${agent}-${stamp}`);
let profile = await createReadOnlyProfile(root, `debug-${agent}-${stamp}`);
if (flags.has("--allow-all-profile") || flags.has("--allow-temp-writes")) {
  const p = resolve(root, ".agent-state", `${flags.has("--allow-all-profile") ? "allowall" : "allowtemp"}-${stamp}.sb`);
  const body = flags.has("--allow-all-profile")
    ? "(version 1)\n(allow default)\n"
    : `(version 1)\n(allow default)\n(deny file-write* (require-not (subpath "${profile.stateDir.replaceAll('"', '\\"')}")))\n(allow file-write* (subpath "/private/var/folders") (subpath "/private/tmp") (subpath "/tmp"))\n`;
  await writeFile(p, body, { mode: 0o600 });
  profile = { ...profile, profilePath: p };
}
const logDir = resolve(stateDir, "logs");
const home = realHome && isCodex ? "/Users/mac/.codex" : resolve(stateDir, "home");
const tmp = resolve(stateDir, "tmp");
await mkdir(logDir, { recursive: true, mode: 0o700 });
await mkdir(tmp, { recursive: true, mode: 0o700 });
if (!realHome) await mkdir(home, { recursive: true, mode: 0o700 });
for (const d of ["data", "config"]) await mkdir(resolve(stateDir, d), { recursive: true, mode: 0o700 });
if (!realHome && flags.has("--copy-auth")) {
  if (isCodex) {
    await copyFile("/Users/mac/.codex/auth.json", resolve(home, "auth.json"));
    await chmod(resolve(home, "auth.json"), 0o600);
  } else {
    await copyFile("/Users/mac/.local/share/opencode/auth.json", resolve(stateDir, "data", "auth.json"));
    await chmod(resolve(stateDir, "data", "auth.json"), 0o600);
  }
}
const suffix = [useSandbox ? "sandbox" : "nosandbox", realHome ? "realhome" : "isolated", fullEnv ? "fullenv" : "minimal"].join("-");
const out = resolve(root, "logs", `${agent}-protocol-${suffix}.jsonl`);
const record = (event) => appendFile(out, `${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`, { mode: 0o600 });

const minimal = isCodex
  ? { HOME: realHome ? "/Users/mac" : home, PATH: "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin", TMPDIR: tmp, CODEX_HOME: home }
  : {
      HOME: realHome ? "/Users/mac" : home,
      PATH: "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",
      TMPDIR: tmp,
      XDG_DATA_HOME: resolve(stateDir, "data"),
      OPENCODE_CONFIG_DIR: resolve(stateDir, "config"),
      OPENCODE_DB: resolve(stateDir, "data", "opencode.db"),
      OPENCODE_DISABLE_AUTOUPDATE: "true",
    };
const env = fullEnv ? { ...process.env, ...minimal } : minimal;

const args = isCodex ? [...AGENTS.codex.args, "--log-dir", logDir] : AGENTS.opencode.args;
if (isCodex && flags.has("--no-plugins")) {
  args.push("-c", 'plugins."codex-app-tools@openai-bundled".enabled=false');
}
let turnDone;
const done = new Promise((r) => (turnDone = r));
const peer = new JsonlPeer(useSandbox ? "/usr/bin/sandbox-exec" : AGENTS[agent].command, useSandbox ? ["-f", profile.profilePath, AGENTS[agent].command, ...args] : args, "/Users/mac/Projects/padimi-ai", (e) => {
  if (e.kind === "stderr") void record({ kind: "stderr", text: sanitizeDiagnostic(e.text).slice(0, 800) });
  if (e.kind === "protocol_error") void record({ kind: "protocol_error" });
  if (e.kind === "request") {
    void record({ kind: "request", method: e.message.method, params: sanitizeDiagnostic(JSON.stringify(e.message.params)).slice(0, 800) });
    e.respond({ decision: "decline" });
  }
  if (e.kind === "notification") {
    const m = e.message.method;
    if (m === "item/agentMessage/delta") void record({ kind: "delta", text: sanitizeDiagnostic(e.message.params?.delta || "").slice(0, 600) });
    else if (m === "session/update") void record({ kind: "session_update", update: sanitizeDiagnostic(JSON.stringify(e.message.params?.update)).slice(0, 600) });
    else void record({ kind: "notification", method: m, params: sanitizeDiagnostic(JSON.stringify(e.message.params)).slice(0, 900) });
    if (m === "turn/completed") turnDone();
  }
}, { codexWire: isCodex, env });

const task = "Read README.md and reply in one sentence with its purpose. Text only; no file changes.";
try {
  const initParams = isCodex
    ? { clientInfo: { name: "debug", version: "1" } }
    : { protocolVersion: 1, clientInfo: { name: "debug", version: "1" }, clientCapabilities: {} };
  await record({ kind: "sent", method: "initialize" });
  const init = await peer.request("initialize", initParams, 15000);
  await record({ kind: "received", method: "initialize", result: sanitizeDiagnostic(JSON.stringify(init)).slice(0, 800) });
  if (isCodex) {
    peer.notify("initialized");
    const thread = await peer.request("thread/start", { cwd: "/Users/mac/Projects/padimi-ai", approvalPolicy: "never", sandbox: "read-only", ephemeral: true, personality: "pragmatic" }, 15000);
    await record({ kind: "received", method: "thread/start", result: sanitizeDiagnostic(JSON.stringify(thread)).slice(0, 800) });
    const tid = thread.thread?.id || thread.id;
    await peer.request("turn/start", { threadId: tid, input: [{ type: "text", text: task }] }, 15000);
    await record({ kind: "sent", method: "turn/start" });
  } else {
    const session = await peer.request("session/new", { cwd: "/Users/mac/Projects/padimi-ai", mcpServers: [] }, 15000);
    await record({ kind: "received", method: "session/new", result: sanitizeDiagnostic(JSON.stringify(session)).slice(0, 400) });
    const response = await peer.request("session/prompt", { sessionId: session.sessionId, prompt: [{ type: "text", text: task }] }, 15000);
    await record({ kind: "received", method: "session/prompt", result: sanitizeDiagnostic(JSON.stringify(response)).slice(0, 800) });
  }
  await Promise.race([done, new Promise((r) => setTimeout(r, 30000))]);
} catch (err) {
  await record({ kind: "error", error: sanitizeDiagnostic(String(err.message)).slice(0, 1000) });
} finally {
  await peer.close();
  await record({ kind: "closed" });
}
console.log(`debug log: ${out}`);
process.exit(0);
