import { readFile, writeFile, mkdir, open, unlink, rename } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname } from "node:path";

const TERMINAL_OK = new Set(["VERIFIED", "CLOSED"]);
const FAILED_JOB_STATES = new Set(["failed", "interrupted", "cancelled"]);
const RESERVED = /\b(deploy|deployment|credential|credentials|secret|rotate|production data|pricing|refund|payout|git push|git commit|release|migration|subscription|security|permission|permissions|access control|role)\b/i;
const LOCK_STALE_MS = 5 * 60 * 1000;

const TRANSITIONS = {
  PROPOSED: ["APPROVED", "CANCELLED"],
  APPROVED: ["READY"],
  READY: ["ASSIGNED", "BLOCKED"],
  ASSIGNED: ["IN_PROGRESS", "BLOCKED", "INTERRUPTED"],
  IN_PROGRESS: ["IMPLEMENTATION_COMPLETE", "BLOCKED", "INTERRUPTED"],
  IMPLEMENTATION_COMPLETE: ["QA_REVIEW", "BLOCKED"],
  QA_REVIEW: ["VERIFIED", "CORRECTIONS_REQUIRED", "BLOCKED", "INTERRUPTED"],
  CORRECTIONS_REQUIRED: ["IN_PROGRESS", "BLOCKED"],
  VERIFIED: ["CLOSED"],
  CLOSED: [],
  BLOCKED: ["READY"],
  FAILED: ["READY"],
  INTERRUPTED: ["READY"],
  CANCELLED: []
};

async function readLedger(path) {
  try { return JSON.parse(await readFile(path, "utf8")); }
  catch (err) {
    if (err.code === "ENOENT") return null;
    throw new Error("programme ledger unreadable: " + err.message);
  }
}

export function parseVerdict(text) {
  const raw = String(text || "").toLowerCase()
    .replace(/\bno\s+defects?\b/g, "clean")
    .replace(/\bzero\s+defects?\b/g, "clean");
  if (/(\bfail\b|failed|\bdefects?\b|blocker|critical|must fix|not ok|reject)/.test(raw)) return "corrections";
  if (/^\s*(verdict\s*:\s*)?pass\b/.test(raw) || /\bverdict\s*:\s*pass\b/.test(raw)) return "pass";
  return "corrections";
}

export class Programme {
  constructor({ path, manager, maxAttempts = 3 }) {
    this.path = path;
    this.manager = manager;
    this.ledger = { version: 1, engine: "running", maxAttempts, updatedAt: new Date().toISOString(), tasks: [] };
    this.ticking = false;
    this.dirty = false;
  }

  static async load({ path, manager, maxAttempts }) {
    const programme = new Programme({ path, manager, maxAttempts });
    const saved = await readLedger(path);
    if (saved !== null) {
      if (!Array.isArray(saved.tasks)) throw new Error("programme ledger is malformed: tasks must be an array");
      programme.ledger = { ...programme.ledger, ...saved };
    }
    return programme;
  }

  async #save() {
    this.ledger.updatedAt = new Date().toISOString();
    await mkdir(dirname(this.path), { recursive: true });
    const tmp = this.path + ".tmp";
    await writeFile(tmp, JSON.stringify(this.ledger, null, 2), { mode: 0o600 });
    await rename(tmp, this.path);
    this.dirty = false;
  }

  async #acquireLock() {
    const token = JSON.stringify({ pid: process.pid, at: new Date().toISOString(), token: randomUUID() });
    try {
      const handle = await open(this.path + ".lock", "wx", 0o600);
      await handle.writeFile(token);
      await handle.close();
      this.lockToken = token;
      return true;
    } catch {
      try {
        const raw = await readFile(this.path + ".lock", "utf8");
        const info = JSON.parse(raw);
        if (Date.now() - Date.parse(info.at) > LOCK_STALE_MS) {
          const current = await readFile(this.path + ".lock", "utf8");
          if (current === raw) await unlink(this.path + ".lock");
        }
      } catch { /* lock unreadable: treat as held */ }
      return false;
    }
  }

  async #releaseLock() {
    if (!this.lockToken) return;
    try {
      const current = await readFile(this.path + ".lock", "utf8");
      if (current === this.lockToken) await unlink(this.path + ".lock");
    } catch { /* already gone */ }
    this.lockToken = null;
  }

  async #reload() {
    const saved = await readLedger(this.path);
    if (saved === null) return;
    if (!Array.isArray(saved.tasks)) throw new Error("programme ledger is malformed: tasks must be an array");
    this.ledger = { ...this.ledger, ...saved };
  }

  async #withLock(fn) {
    if (!(await this.#acquireLock())) throw new Error("programme ledger is locked by another process; retry shortly");
    try { await this.#reload(); return await fn(); } finally { await this.#releaseLock(); }
  }

  #log(task, event) {
    task.history = [...(task.history || []), { at: new Date().toISOString(), event, state: task.state }].slice(-500);
  }

  #set(task, state, event) {
    const from = task.state;
    if (state !== from && !(TRANSITIONS[from] || []).includes(state)) throw new Error(`invalid transition ${from} -> ${state} for ${task.id}`);
    task.state = state;
    this.dirty = true;
    this.#log(task, event);
  }

  #hasCycle() {
    const state = new Map();
    const visit = (id) => {
      if (state.get(id) === "visiting") return true;
      if (state.get(id) === "done") return false;
      state.set(id, "visiting");
      for (const dep of this.task(id)?.dependsOn || []) if (this.task(dep) && visit(dep)) return true;
      state.set(id, "done");
      return false;
    };
    return this.ledger.tasks.some((t) => visit(t.id));
  }

  task(id) { return this.ledger.tasks.find((t) => t.id === id); }

  snapshot() {
    return {
      engine: this.ledger.engine,
      maxAttempts: this.ledger.maxAttempts,
      updatedAt: this.ledger.updatedAt,
      tasks: this.ledger.tasks.map((t) => ({
        id: t.id, title: t.title, state: t.state, attempts: t.attempts, corrections: t.corrections, recoveries: t.recoveries, approvalRequired: t.approvalRequired,
        dependsOn: t.dependsOn, jobId: t.jobId, reviewJobId: t.reviewJobId, defects: t.defects, lastError: t.lastError
      }))
    };
  }

  async addTask(args) { return this.#withLock(() => this.#addTask(args)); }
  async #addTask({ id, title, taskText, acceptance = "", agent = "opencode", reviewer = "codex", dependsOn = [], approvalRequired = false, priority = 100 }) {
    if (!id || !taskText) throw new Error("id and taskText are required");
    if (this.task(id)) throw new Error(`task ${id} already exists`);
    if (agent !== "opencode" || reviewer !== "codex") throw new Error("development tasks must be implemented by opencode and independently reviewed by codex");
    const deps = [...new Set(dependsOn)];
    if (deps.includes(id)) throw new Error("a task cannot depend on itself");
    for (const dep of deps) if (!this.task(dep)) throw new Error(`unknown dependency ${dep}`);
    const reserved = RESERVED.test(`${taskText} ${acceptance}`);
    const task = {
      id, title: title || id, taskText, acceptance, agent, reviewer, dependsOn: deps,
      approvalRequired: Boolean(approvalRequired) || reserved, priority,
      state: "PROPOSED", attempts: 0, corrections: 0, recoveries: 0, jobId: null, reviewJobId: null, defects: null, lastError: null, history: []
    };
    this.#log(task, "added");
    this.ledger.tasks.push(task);
    if (this.#hasCycle()) { this.ledger.tasks.pop(); throw new Error("dependency cycle detected"); }
    await this.#save();
    return task;
  }

  async approve(id, confirmation) { return this.#withLock(() => this.#approve(id, confirmation)); }
  async #approve(id, confirmation) {
    const task = this.task(id);
    if (!task) throw new Error("unknown task id");
    if (confirmation !== "APPROVE") throw new Error("confirmation must be the literal string APPROVE");
    if (!["PROPOSED", "APPROVED"].includes(task.state)) throw new Error(`task cannot be approved from ${task.state}`);
    task.approvedAt = new Date().toISOString();
    this.#set(task, "APPROVED", "owner approved");
    await this.#save();
    return task;
  }

  async retry(id) { return this.#withLock(() => this.#retry(id)); }
  async #retry(id) {
    const task = this.task(id);
    if (!task) throw new Error("unknown task id");
    if (!["BLOCKED", "FAILED", "INTERRUPTED"].includes(task.state)) throw new Error(`task cannot be retried from ${task.state}`);
    if (task.corrections >= this.ledger.maxAttempts) throw new Error("correction ceiling reached; an owner must raise maxAttempts explicitly");
    task.lastError = null;
    this.#set(task, "READY", "owner retry");
    await this.#save();
    return task;
  }

  async pause() { return this.#withLock(async () => { this.ledger.engine = "paused"; await this.#save(); }); }
  async resume() { return this.#withLock(async () => { this.ledger.engine = "running"; await this.#save(); }); }

  #jobState(id) { try { return this.manager.status(id); } catch { return null; } }
  #jobResult(id) { try { return this.manager.results(id); } catch { return null; } }
  #busy() { try { return this.manager.list().some((j) => ["pending_approval", "running"].includes(j.state)); } catch { return false; } }

  #depsSatisfied(task) {
    return (task.dependsOn || []).every((dep) => { const t = this.task(dep); return t && TERMINAL_OK.has(t.state); });
  }

  async #startReview(task) {
    const text = `Independently review the implementation below against the acceptance criteria. Report defects with severity. If acceptable reply exactly PASS. Otherwise reply DEFECTS and list them.\n\nTASK: ${task.taskText}\nACCEPTANCE: ${task.acceptance}\nIMPLEMENTATION RESULT:\n${String(task.lastResult || "").slice(0, 6000)}`;
    const job = await this.manager.submit({ agent: task.reviewer, task: text.slice(0, 12000) });
    await this.manager.approve(job.id);
    task.reviewJobId = job.id;
    this.#set(task, "QA_REVIEW", "independent review started");
  }

  async #startCorrection(task) {
    const text = `Correct the defects found by independent review.\n\nACCEPTANCE: ${task.acceptance}\nDEFECT REPORT:\n${String(task.defects || "").slice(0, 6000)}\nORIGINAL TASK: ${task.taskText}`;
    task.corrections += 1;
    const job = await this.manager.submit({ agent: task.agent, task: text.slice(0, 12000) });
    await this.manager.approve(job.id);
    task.jobId = job.id;
    this.#set(task, "IN_PROGRESS", "correction started");
  }

  async #reconcile() {
    for (const task of this.ledger.tasks) {
      if (task.state === "INTERRUPTED") this.#recover(task);
      if (task.state === "ASSIGNED") {
        const st = this.#jobState(task.jobId);
        if (!st || st.state === "interrupted") { this.#recover(task); continue; }
        if (st.state === "running") { this.#set(task, "IN_PROGRESS", "implementation running"); continue; }
        if (FAILED_JOB_STATES.has(st.state)) { task.lastError = st.error || st.state; this.#set(task, "BLOCKED", `implementation ${st.state}`); continue; }
        this.#set(task, "IN_PROGRESS", "implementation running");
      }
      if (task.state === "IN_PROGRESS") {
        const st = this.#jobState(task.jobId);
        if (!st || st.state === "interrupted") { this.#recover(task); continue; }
        if (st.state === "completed") {
          task.lastResult = (this.#jobResult(task.jobId) || {}).result || "";
          this.#set(task, "IMPLEMENTATION_COMPLETE", "implementation completed");
          try { await this.#startReview(task); }
          catch (err) { task.lastError = err?.message || "review dispatch failed"; this.#set(task, "BLOCKED", "review dispatch failed"); }
        } else if (FAILED_JOB_STATES.has(st.state)) {
          task.lastError = st.error || st.state;
          this.#set(task, "BLOCKED", `implementation ${st.state}`);
        }
        continue;
      }
      if (task.state === "QA_REVIEW") {
        const st = this.#jobState(task.reviewJobId);
        if (!st || st.state === "interrupted") { this.#recover(task); continue; }
        if (st.state === "completed") {
          const review = (this.#jobResult(task.reviewJobId) || {}).result || "";
          if (parseVerdict(review) === "pass") {
            this.#set(task, "VERIFIED", "independent review passed");
            this.#set(task, "CLOSED", "closed after verification");
          } else {
            task.defects = review.slice(0, 6000);
            if (task.corrections < this.ledger.maxAttempts) {
              this.#set(task, "CORRECTIONS_REQUIRED", "defects reported");
              try { await this.#startCorrection(task); }
              catch (err) { task.lastError = err?.message || "correction dispatch failed"; this.#set(task, "BLOCKED", "correction dispatch failed"); }
            } else {
              this.#set(task, "BLOCKED", "max correction attempts reached; owner review required");
            }
          }
        } else if (FAILED_JOB_STATES.has(st.state)) {
          task.lastError = st.error || st.state;
          this.#set(task, "BLOCKED", `review ${st.state}`);
        }
      }
    }
  }

  #recover(task) {
    task.recoveries = (task.recoveries || 0) + 1;
    if (task.recoveries <= 2) {
      task.lastError = "auto-recovered from interrupted job";
      this.#set(task, "INTERRUPTED", "job interrupted after restart; auto-requeue");
      this.#set(task, "READY", "requeued after interruption");
    } else {
      task.lastError = "repeated interruptions; owner retry required";
      this.#set(task, "BLOCKED", "recovery limit reached");
    }
  }
  #ordered() {
    return [...this.ledger.tasks].sort((a, b) => (a.priority - b.priority) || String(a.id).localeCompare(String(b.id)));
  }

  async #dispatch() {
    if (this.#busy()) return;
    for (const task of this.#ordered()) {
      if (task.state === "PROPOSED") {
        if (task.approvalRequired) continue;
        this.#set(task, "APPROVED", "routine task auto-approved");
      }
      if (task.state === "APPROVED") {
        if (!this.#depsSatisfied(task)) continue;
        this.#set(task, "READY", "dependencies satisfied");
      }
      if (task.state !== "READY") continue;
      task.attempts += 1;
      let job;
      try {
        job = await this.manager.submit({ agent: task.agent, task: `${task.taskText}\n\nACCEPTANCE CRITERIA: ${task.acceptance}`.slice(0, 12000) });
      } catch (err) {
        task.attempts -= 1;
        task.lastError = err?.message || "dispatch failed";
        this.#set(task, task.state, "dispatch failed");
        return;
      }
      task.jobId = job.id;
      this.#set(task, "ASSIGNED", `submitted to ${task.agent}`);
      await this.#save();
      try {
        await this.manager.approve(job.id);
      } catch (err) {
        task.lastError = err?.message || "approval failed";
        this.#set(task, "BLOCKED", "submitted but not started; manual approval required");
        return;
      }
      return;
    }
  }

  async tick() {
    if (this.ticking) return this.snapshot();
    if (!(await this.#acquireLock())) return this.snapshot();
    await this.#reload();
    this.ticking = true;
    try {
      await this.#reconcile();
      if (this.ledger.engine === "running") await this.#dispatch();
      if (this.dirty) await this.#save();
    } finally {
      this.ticking = false;
      await this.#releaseLock();
    }
    return this.snapshot();
  }
}
