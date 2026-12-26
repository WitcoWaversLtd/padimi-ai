import http from "node:http";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

export const AGENTS = Object.freeze({
  opencode: { command: "/Users/mac/.opencode/bin/opencode", args: ["acp"], versionArgs: ["--version"] },
  codex: { command: "/Users/mac/.codex/packages/standalone/current/codex", args: ["app-server", "--listen", "stdio://"], versionArgs: ["--version"] }
});

export function version(command, args) {
  try {
    const result = spawnSync(command, args, { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "pipe"] });
    const output = `${result.stdout || ""}\n${result.stderr || ""}`.trim().split("\n")[0] || null;
    return { available: result.status === 0, version: output };
  } catch { return { available: false, version: null }; }
}

export function agentVersions() {
  return Object.fromEntries(Object.entries(AGENTS).map(([name, agent]) => [name, version(agent.command, agent.versionArgs)]));
}

export function createHealthServer(config) {
  return http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method !== "GET") {
      res.writeHead(405, { Allow: "GET" });
      return res.end(JSON.stringify({ error: "Read-only health server: GET only." }));
    }
    if (req.url === "/health") {
      res.writeHead(200);
      return res.end(JSON.stringify({ status: "ok", mode: config.mode, taskExecution: Boolean(config.allowTaskExecution),
        agentExecution: config.enabledAgents || { codex: false, opencode: false },
        fileWrites: config.allowFileWrites !== undefined ? config.allowFileWrites : false, gitMutation: config.allowGitMutation !== undefined ? config.allowGitMutation : false, deployment: config.allowDeployment !== undefined ? config.allowDeployment : false }, null, 2));
    }
    if (req.url === "/agents") {
      res.writeHead(200);
      return res.end(JSON.stringify({
        ...agentVersions(),
        projectDirectoryExists: existsSync(config.projectPath),
        note: "Version and path checks only. No agent task was started."
      }, null, 2));
    }
    res.writeHead(404);
    res.end(JSON.stringify({ error: "Not found", availableRoutes: ["/health", "/agents"] }));
  });
}
