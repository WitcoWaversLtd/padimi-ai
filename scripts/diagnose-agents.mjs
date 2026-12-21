#!/usr/bin/env node
// Diagnose Codex App Server and OpenCode ACP protocol startup, with and without
// the bridge read-only sandbox. Prints sanitized diagnostics only; never keys.
import { resolve } from "node:path";
import { JsonlPeer, createReadOnlyProfile, sanitizeDiagnostic } from "../bridge/agent-manager.mjs";
import { AGENTS } from "../bridge/server.mjs";

const root = resolve(import.meta.dirname, "..");
const sandboxOnly = process.argv.includes("--sandbox");
const stamp = Date.now();

async function probe(agent, useSandbox) {
  const label = `${agent}${useSandbox ? " (sandboxed)" : " (unsandboxed)"}`;
  let cmd = AGENTS[agent].command;
  let args = AGENTS[agent].args;
  let env = {};
  if (useSandbox) {
    const home = resolve(root, ".agent-state", `diag-${agent}-${stamp}`);
    const profile = await createReadOnlyProfile(root, `diag-${agent}-${stamp}`);
    args = ["-f", profile.profilePath, cmd, ...args];
    cmd = "/usr/bin/sandbox-exec";
    env =
      agent === "codex"
        ? { HOME: resolve(home, "home"), PATH: "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin", TMPDIR: resolve(home, "tmp"), CODEX_HOME: resolve(home, "home") }
        : {
            HOME: resolve(home, "home"),
            PATH: "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",
            TMPDIR: resolve(home, "tmp"),
            XDG_DATA_HOME: resolve(home, "data"),
            OPENCODE_CONFIG_DIR: resolve(home, "config"),
            OPENCODE_DB: resolve(home, "data", "opencode.db"),
            OPENCODE_DISABLE_AUTOUPDATE: "true",
          };
  }
  const stderr = [];
  try {
    const peer = new JsonlPeer(cmd, args, "/Users/mac/Projects/padimi-ai", (e) => {
      if (e.kind === "stderr") stderr.push(e.text);
    }, { codexWire: agent === "codex", env });
    const params = agent === "codex"
      ? { clientInfo: { name: "diag", version: "1" } }
      : { protocolVersion: 1, clientInfo: { name: "diag", version: "1" }, clientCapabilities: {} };
    const result = await peer.request("initialize", params, 12000);
    console.log(`${label}: OK ${JSON.stringify(result).slice(0, 260)}`);
    await peer.close();
  } catch (err) {
    console.log(`${label}: FAILED ${sanitizeDiagnostic(String(err.message)).slice(0, 300)}`);
    console.log(`${label}: stderr ${sanitizeDiagnostic(stderr.join("")).slice(0, 1200)}`);
  }
}

for (const agent of ["codex", "opencode"]) {
  if (!sandboxOnly) await probe(agent, false);
  await probe(agent, true);
}
process.exit(0);
