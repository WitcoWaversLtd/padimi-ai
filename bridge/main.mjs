import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { AgentManager, redact } from "./agent-manager.mjs";
import { agentVersions, createHealthServer } from "./server.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(resolve(root, "config/bridge.json"), "utf8"));

function content(value) { return { content: [{ type: "text", text: redact(JSON.stringify(value, null, 2)) }] }; }

export function createMcpServer(manager) {
  const server = new McpServer({ name: "padi-mi-local-bridge", version: "0.2.0" });
  server.registerTool("agent_status", { description: "Show installed agent versions, task-execution readiness, and queued/running task state.", inputSchema: {} }, async () => content({ agents: manager.agentStatus(agentVersions()), tasks: manager.list() }));
  server.registerTool("submit_task", { description: "Submit a bounded Padi Mi development task. The agent will not start until approve_task is explicitly called; agent sessions are read-only.", inputSchema: { agent: z.enum(["codex", "opencode"]), task: z.string().min(1).max(12000) } }, async ({ agent, task }) => {
    try { return content(await manager.submit({ agent, task })); } catch (err) { return content({ error: redact(err.message) }); }
  });
  server.registerTool("approve_task", { description: "Explicitly approve starting a submitted read-only agent task. This does not authorize file changes.", inputSchema: { taskId: z.string().uuid() } }, async ({ taskId }) => {
    try { return content(await manager.approve(taskId)); } catch (err) { return content({ error: redact(err.message) }); }
  });
  server.registerTool("task_status", { description: "Get task state and monitoring details.", inputSchema: { taskId: z.string().uuid() } }, async ({ taskId }) => {
    try { return content(manager.status(taskId)); } catch (err) { return content({ error: redact(err.message) }); }
  });
  server.registerTool("task_result", { description: "Retrieve a completed task result.", inputSchema: { taskId: z.string().uuid() } }, async ({ taskId }) => {
    try { return content(manager.results(taskId)); } catch (err) { return content({ error: redact(err.message) }); }
  });
  server.registerTool("propose_change", { description: "Capture a proposed diff from a completed task into a pending owner-review proposal. Does not apply anything.", inputSchema: { taskId: z.string().uuid() } }, async ({ taskId }) => {
    try { return content(await manager.captureProposal(taskId)); } catch (err) { return content({ error: redact(err.message) }); }
  });
  server.registerTool("review_change", { description: "Owner review: show a captured diff and its current approval state. Read-only.", inputSchema: { proposalId: z.string().uuid() } }, async ({ proposalId }) => {
    try { return content(await manager.reviewProposal(proposalId)); } catch (err) { return content({ error: redact(err.message) }); }
  });
  server.registerTool("decide_change", { description: "Owner explicitly approves or rejects a reviewed proposal. Approving does not apply the diff.", inputSchema: { proposalId: z.string().uuid(), decision: z.enum(["approve", "reject"]), reason: z.string().max(2000).optional() } }, async ({ proposalId, decision, reason }) => {
    try { return content(await manager.decideProposal(proposalId, decision, reason)); } catch (err) { return content({ error: redact(err.message) }); }
  });
  server.registerTool("apply_approved_change", { description: "Apply an owner-approved diff after integrity and path checks. Requires confirmation: APPLY. Never commits, pushes, or deploys.", inputSchema: { proposalId: z.string().uuid(), confirmation: z.literal("APPLY") } }, async ({ proposalId, confirmation }) => {
    try { return content(await manager.applyProposal(proposalId, confirmation)); } catch (err) { return content({ error: redact(err.message) }); }
  });
  return server;
}

export async function startBridge() {
  const implAllowPath = resolve(root, "impl");
  const manager = new AgentManager({ root, projectPath: config.projectPath, enabledAgents: config.enabledAgents, implAllowPath });
  await manager.restore();
  const health = createHealthServer(config);
  health.listen(config.port, config.host, () => console.error(`Padi Mi Local Bridge health: http://${config.host}:${config.port}`));
  health.on("error", (error) => console.error("Health server error:", redact(error.message)));
  const mcp = createMcpServer(manager);
  await mcp.connect(new StdioServerTransport());
  console.error("Padi Mi Local Bridge MCP stdio ready; agent execution requires approval and is read-only.");
  return { health, mcp, manager };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await startBridge();