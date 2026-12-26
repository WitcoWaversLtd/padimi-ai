import assert from "node:assert/strict";
import { after, test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Programme, parseVerdict } from "../bridge/programme.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
let scratch;
after(async () => { if (scratch) await rm(scratch, { recursive: true, force: true }); });

class FakeManager {
  constructor() { this.jobs = new Map(); this.seq = 0; }
  async submit({ agent, task }) {
    if (this.failNextSubmit) { this.failNextSubmit = false; throw new Error("agent unavailable"); }
    const id = `job-${++this.seq}`;
    this.jobs.set(id, { id, agent, task, state: "pending_approval" });
    return { id, agent, state: "pending_approval" };
  }
  async approve(id) {
    const job = this.jobs.get(id);
    if (!job) throw new Error("unknown task id");
    job.state = "running";
    return { id, state: "running" };
  }
  complete(id, result) { const job = this.jobs.get(id); job.state = "completed"; job.result = result; }
  fail(id, error) { const job = this.jobs.get(id); job.state = "failed"; job.error = error; }
  interrupt(id) { const job = this.jobs.get(id); job.state = "interrupted"; job.error = "bridge restarted"; }
  status(id) { const job = this.jobs.get(id); if (!job) throw new Error("unknown task id"); return { id, state: job.state, error: job.error || null }; }
  results(id) { const job = this.jobs.get(id); if (!job) throw new Error("unknown task id"); return { id, state: job.state, result: job.state === "completed" ? job.result : null }; }
  list() { return [...this.jobs.values()].map((j) => ({ id: j.id, state: j.state })); }
  running() { return [...this.jobs.values()].filter((j) => j.state === "running"); }
}

async function fixture() {
  scratch = await mkdtemp(resolve(root, ".programme-test-"));
  const manager = new FakeManager();
  const programme = await Programme.load({ path: resolve(scratch, "programme.json"), manager });
  return { manager, programme };
}

test("engine runs implementation, review, verification and the next dependent task without intervention", async () => {
  const { manager, programme } = await fixture();
  await programme.addTask({ id: "T-A", taskText: "Implement A", acceptance: "A works" });
  await programme.addTask({ id: "T-B", taskText: "Implement B", dependsOn: ["T-A"], approvalRequired: true });

  await programme.tick();
  assert.equal(programme.task("T-A").state, "ASSIGNED");
  await programme.tick();
  assert.equal(programme.task("T-A").state, "IN_PROGRESS");

  manager.complete(manager.running()[0].id, "A implemented");
  await programme.tick();
  assert.equal(programme.task("T-A").state, "QA_REVIEW");

  manager.complete(manager.running()[0].id, "PASS - no defects");
  await programme.tick();
  assert.equal(programme.task("T-A").state, "CLOSED");
  assert.equal(programme.task("T-B").state, "PROPOSED");

  await programme.approve("T-B", "APPROVE");
  await programme.tick();
  assert.equal(programme.task("T-B").state, "ASSIGNED");
});

test("defects route back for correction and block after max attempts", async () => {
  const { manager, programme } = await fixture();
  await programme.addTask({ id: "T-C", taskText: "Implement C" });
  await programme.tick();
  for (let round = 0; round < 4; round++) {
    await programme.tick();
    manager.complete(manager.running()[0].id, `impl round ${round}`);
    await programme.tick();
    manager.complete(manager.running()[0].id, "DEFECTS: missing tenant isolation");
    await programme.tick();
    if (round < 3) assert.equal(programme.task("T-C").state, "IN_PROGRESS");
  }
  assert.equal(programme.task("T-C").state, "BLOCKED");
  assert.equal(programme.task("T-C").corrections, 3);
  await assert.rejects(programme.retry("T-C"), /correction ceiling reached/);
  assert.equal(programme.task("T-C").corrections, 3);
});

test("reserved tasks wait for owner approval; pause stops dispatch; retry requeues", async () => {
  const { manager, programme } = await fixture();
  await programme.addTask({ id: "T-R", taskText: "Reserved", approvalRequired: true });
  await programme.tick();
  assert.equal(programme.task("T-R").state, "PROPOSED");

  await programme.approve("T-R", "APPROVE");
  await programme.pause();
  await programme.tick();
  assert.equal(programme.task("T-R").state, "APPROVED");

  await programme.resume();
  await programme.tick();
  assert.equal(programme.task("T-R").state, "ASSIGNED");

  await programme.tick();
  manager.fail(manager.running()[0].id, "agent crashed");
  await programme.tick();
  assert.equal(programme.task("T-R").state, "BLOCKED");
  await programme.retry("T-R");
  assert.equal(programme.task("T-R").state, "READY");
  assert.equal(programme.task("T-R").attempts, 1, "retry must not reset the correction ceiling");
});

test("programme state persists across restarts without resuming live sessions", async () => {
  const { manager, programme } = await fixture();
  await programme.addTask({ id: "T-P", taskText: "Persist me" });
  await programme.tick();
  const reloaded = await Programme.load({ path: programme.path, manager });
  assert.equal(reloaded.task("T-P").state, "ASSIGNED");
  assert.equal(reloaded.task("T-P").attempts, 1);
});

test("review verdicts are conservative", () => {
  assert.equal(parseVerdict("PASS"), "pass");
  assert.equal(parseVerdict("No defects found, looks good"), "corrections");
  assert.equal(parseVerdict("PASS - no defects"), "pass");
  assert.equal(parseVerdict("FAIL: tenant check missing"), "corrections");
  assert.equal(parseVerdict("DEFECTS: 2 issues"), "corrections");
  assert.equal(parseVerdict("unclear output"), "corrections");
});

test("task registration enforces the agent hierarchy, dependencies and reserved heuristics", async () => {
  const { programme } = await fixture();
  await assert.rejects(programme.addTask({ id: "X-1", taskText: "Self review", reviewer: "opencode" }), /implemented by opencode and independently reviewed by codex/);
  await assert.rejects(programme.addTask({ id: "X-2", taskText: "Depends on ghost", dependsOn: ["NOPE"] }), /unknown dependency/);
  const reserved = await programme.addTask({ id: "X-3", taskText: "Deploy the new build to production" });
  assert.equal(reserved.approvalRequired, true);
  const routine = await programme.addTask({ id: "X-4", taskText: "Add a unit test for the parser" });
  assert.equal(routine.approvalRequired, false);
  await assert.rejects(programme.approve("X-3"), /literal string APPROVE/);
});

test("a held lock prevents a second process from mutating the ledger", async () => {
  const { programme } = await fixture();
  await programme.addTask({ id: "T-L", taskText: "Lock check" });
  const { open } = await import("node:fs/promises");
  const handle = await open(programme.path + ".lock", "w");
  await handle.writeFile(JSON.stringify({ pid: 999999, at: new Date().toISOString() }));
  await handle.close();
  await programme.tick();
  assert.equal(programme.task("T-L").state, "PROPOSED", "locked tick must not dispatch");
  await assert.rejects(programme.addTask({ id: "T-M", taskText: "Mutation under lock" }), /locked by another process/);
});

test("an interrupted job is requeued automatically within the recovery limit", async () => {
  const { manager, programme } = await fixture();
  await programme.addTask({ id: "T-I", taskText: "Recover me" });
  await programme.tick();
  const first = programme.task("T-I").jobId;
  manager.interrupt(first);
  await programme.tick();
  assert.equal(programme.task("T-I").recoveries, 1);
  assert.equal(programme.task("T-I").state, "ASSIGNED", "recovered task is requeued and re-dispatched in one tick");
  assert.notEqual(programme.task("T-I").jobId, first);
});

test("a failed review handoff blocks the task instead of escaping", async () => {
  const { manager, programme } = await fixture();
  await programme.addTask({ id: "T-H", taskText: "Handoff failure" });
  await programme.tick();
  await programme.tick();
  manager.complete(manager.running()[0].id, "implemented");
  manager.failNextSubmit = true;
  await programme.tick();
  assert.equal(programme.task("T-H").state, "BLOCKED");
  assert.match(programme.task("T-H").lastError, /agent unavailable/);
});
