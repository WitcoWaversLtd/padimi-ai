#!/usr/bin/env node
// Live, read-only model probe through the real bridge runner.
// Submits a benign task, approves it explicitly, waits for a model response.
// Prints only redacted status/result text. Never prints credentials.
import { resolve } from "node:path";
import { AgentManager, sanitizeDiagnostic } from "../bridge/agent-manager.mjs";

const root = resolve(import.meta.dirname, "..");
const taskText =
  "Read README.md in the current repository and reply in one sentence with its purpose. " +
  "Reply with text only. Do not edit, create, delete, stage, commit, push, or deploy anything.";
const agent = process.argv[2] || "codex";
const waitMs = Number(process.argv[3] || 120000);

const manager = new AgentManager({
  root,
  projectPath: "/Users/mac/Projects/padimi-ai",
  enabledAgents: { codex: true, opencode: true },
});
const job = await manager.submit({ agent, task: taskText });
console.log(`${agent}: submitted ${job.id}`);
await manager.approve(job.id);
const deadline = Date.now() + waitMs;
while (Date.now() < deadline) {
  const status = manager.status(job.id);
  if (["completed", "failed", "cancelled", "interrupted"].includes(status.state)) break;
  await new Promise((r) => setTimeout(r, 500));
}
const final = manager.status(job.id);
console.log(`${agent}: state=${final.state}`);
if (final.error) console.log(`${agent}: error=${sanitizeDiagnostic(final.error).slice(0, 1500)}`);
const result = manager.results(job.id);
if (result.result) console.log(`${agent}: result=${sanitizeDiagnostic(result.result).slice(0, 1500)}`);
process.exit(final.state === "completed" && result.result ? 0 : 1);
