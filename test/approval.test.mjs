import assert from "node:assert/strict";
import { after, test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AgentManager } from "../bridge/agent-manager.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
let scratch;

after(async () => {
  if (scratch) await rm(scratch, { recursive: true, force: true });
});

async function fixture(runner) {
  scratch = await mkdtemp(resolve(root, ".approval-test-"));
  const project = resolve(scratch, "project");
  await mkdir(project, { recursive: true });
  await writeFile(resolve(project, "note.txt"), "before\n");
  const init = spawnSync("git", ["init", "-q"], { cwd: project, encoding: "utf8" });
  assert.equal(init.status, 0, init.stderr);
  const manager = new AgentManager({ root: scratch, projectPath: project, runner, enabledAgents: { codex: true, opencode: true } });
  return { manager, project };
}

async function finish(manager, id) {
  for (let i = 0; i < 100 && manager.status(id).state === "running"; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(manager.status(id).state, "completed");
}

const proposalText = (path = "note.txt") =>
  "```diff\n" +
  `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-before\n+after\n` +
  "```\n";

test("owner approval workflow captures, rejects, approves, verifies integrity and applies", async () => {
  const { manager, project } = await fixture(async () => proposalText());
  const job = await manager.submit({ agent: "codex", task: "Propose a one-line change." });
  await manager.approve(job.id);
  await finish(manager, job.id);

  const proposal = await manager.captureProposal(job.id);
  assert.equal(proposal.state, "pending_review");
  assert.deepEqual(proposal.paths, ["note.txt"]);
  const reviewed = await manager.reviewProposal(proposal.id);
  assert.match(reviewed.diff, /\+after/);
  await assert.rejects(manager.applyProposal(proposal.id, "APPLY"), /only an owner-approved/);

  assert.equal((await manager.decideProposal(proposal.id, "reject", "needs review")).state, "rejected");
  await assert.rejects(manager.decideProposal(proposal.id, "approve"), /cannot be decided from rejected/);
  await assert.rejects(manager.applyProposal(proposal.id, "APPLY"), /only an owner-approved/);

  const second = await manager.captureProposal(job.id);
  assert.equal((await manager.decideProposal(second.id, "approve", "owner approved")).state, "approved");
  await assert.rejects(manager.applyProposal(second.id, "yes"), /literal string APPLY/);

  const stored = resolve(scratch, "proposals", `${second.id}.json`);
  const tampered = JSON.parse(await readFile(stored, "utf8"));
  const originalDiff = tampered.diff;
  tampered.diff = tampered.diff.replace("+after", "+evil");
  await writeFile(stored, JSON.stringify(tampered, null, 2), { mode: 0o600 });
  await assert.rejects(manager.applyProposal(second.id, "APPLY"), /integrity check/);

  tampered.diff = originalDiff;
  await writeFile(stored, JSON.stringify(tampered, null, 2), { mode: 0o600 });
  const applied = await manager.applyProposal(second.id, "APPLY");
  assert.equal(applied.state, "applied");
  assert.equal(await readFile(resolve(project, "note.txt"), "utf8"), "after\n");
  const commits = spawnSync("git", ["rev-list", "--count", "HEAD"], { cwd: project, encoding: "utf8" });
  assert.notEqual(commits.status, 0);

  const audit = await readFile(resolve(scratch, "logs", "execution.jsonl"), "utf8");
  assert.match(audit, /proposal captured; pending owner review/);
  assert.match(audit, /owner rejected proposal/);
  assert.match(audit, /owner approved proposal/);
  assert.match(audit, /approved diff applied by explicit owner action/);
  assert.doesNotMatch(audit, /Propose a one-line change/);
});

test("proposals reject paths outside the project or inside .git", async () => {
  const { manager } = await fixture(async () => proposalText(".git/config"));
  const job = await manager.submit({ agent: "codex", task: "Propose a config change." });
  await manager.approve(job.id);
  await finish(manager, job.id);
  await assert.rejects(manager.captureProposal(job.id), /outside the project or inside .git/);
});
