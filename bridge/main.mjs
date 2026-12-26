import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { AgentManager, redact } from "./agent-manager.mjs";
import { agentVersions, createHealthServer } from "./server.mjs";
import { Programme } from "./programme.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(resolve(root, "config/bridge.json"), "utf8"));

function content(value) { return { content: [{ type: "text", text: redact(JSON.stringify(value, null, 2)) }] }; }

export function createMcpServer(manager, programme = null) {
  const server = new McpServer({ name: "padi-mi-local-bridge", version: "0.2.0" });
  server.registerTool("agent_status", { description: "Show installed agent versions, task-execution readiness, and queued/running task state.", inputSchema: {} }, async () => content({ agents: manager.agentStatus(agentVersions()), tasks: manager.list() }));
  const agentEnum = z.enum(["codex", "opencode"]);
  server.registerTool("submit_task", { description: "Submit a bounded Padi Mi development task. The first agent will not start until approve_task is explicitly called; chained follow-up steps start automatically after their parent completes. All agent sessions are read-only.", inputSchema: { agent: agentEnum, task: z.string().min(1).max(12000), chain: z.array(z.object({ agent: agentEnum, task: z.string().min(1).max(12000) })).max(3).optional() } }, async ({ agent, task, chain }) => {
    try { return content(await manager.submit({ agent, task, chain })); } catch (err) { return content({ error: redact(err.message) }); }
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
  if (programme) {
    server.registerTool("programme_status", { description: "Programme engine state and every task's lifecycle state, attempts and defects.", inputSchema: {} }, async () => content(programme.snapshot()));
    server.registerTool("programme_approve", { description: "Owner approval for a task waiting on a reserved decision. Requires confirmation: APPROVE.", inputSchema: { taskId: z.string().min(1), confirmation: z.literal("APPROVE") } }, async ({ taskId, confirmation }) => {
      try { return content(await programme.approve(taskId, confirmation)); } catch (err) { return content({ error: redact(err.message) }); }
    });
    server.registerTool("programme_pause", { description: "Pause automatic dispatch. Running agent tasks finish normally.", inputSchema: {} }, async () => { await programme.pause(); return content(programme.snapshot()); });
    server.registerTool("programme_resume", { description: "Resume automatic dispatch and advancement, ticking immediately.", inputSchema: {} }, async () => { await programme.resume(); await programme.tick(); return content(programme.snapshot()); });
    server.registerTool("programme_add", { description: "Add a programme task. Routine tasks auto-approve; approvalRequired tasks wait for programme_approve.", inputSchema: { id: z.string().min(1), title: z.string().optional(), taskText: z.string().min(1).max(12000), acceptance: z.string().max(4000).optional(), agent: agentEnum.optional(), reviewer: agentEnum.optional(), dependsOn: z.array(z.string()).max(20).optional(), approvalRequired: z.boolean().optional(), priority: z.number().int().min(0).max(1000).optional() } }, async (args) => {
      try { return content(await programme.addTask(args)); } catch (err) { return content({ error: redact(err.message) }); }
    });
    server.registerTool("programme_retry", { description: "Owner action: reset a BLOCKED/FAILED/INTERRUPTED task to READY without resetting the correction ceiling.", inputSchema: { taskId: z.string().min(1) } }, async ({ taskId }) => {
      try { return content(await programme.retry(taskId)); } catch (err) { return content({ error: redact(err.message) }); }
    });
  }
  return server;
}

export async function startBridge() {
  const implAllowPath = config.implAllowPath || resolve(root, "impl");
  const manager = new AgentManager({ root, projectPath: config.projectPath, enabledAgents: config.enabledAgents, implAllowPath });
  await manager.restore();
  const programme = config.allowOrchestration === false ? null : await Programme.load({ path: resolve(root, "config/programme.json"), manager });
  if (programme) {
    const timer = setInterval(() => { programme.tick().catch(() => {}); }, 1500);
    timer.unref?.();
  }
  const health = createHealthServer(config);
  health.listen(config.port, config.host, () => console.error(`Padi Mi Local Bridge health: http://${config.host}:${config.port}`));
  health.on("error", (error) => console.error("Health server error:", redact(error.message)));
  const mcp = createMcpServer(manager, programme);
  await mcp.connect(new StdioServerTransport());
  console.error("Padi Mi Local Bridge MCP stdio ready; agent execution requires approval and is read-only.");
  return { health, mcp, manager, programme };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await startBridge();