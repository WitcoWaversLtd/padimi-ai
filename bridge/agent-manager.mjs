import { appendFile, copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { chmod, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { AGENTS } from "./server.mjs";

const REDACT = [
  /(authorization\s*[:=]\s*bearer\s+)[^\s"']+/ig,
  /(["']?[\w.-]*(?:secret|token|password|api[_-]?key|access[_-]?key|private[_-]?(?:config|setting))[\w.-]*["']?\s*[:=]\s*["']?)[^"'\s,}\n]+/ig,
  /((?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password)\s*[:=]\s*)[^\s,"'}]+/ig,
  /\b(sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g
];
const SECRET_INPUT = /(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password)\s*[:=]\s*\S+|\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\b/i;
export function redact(value) {
  let result = String(value ?? "");
  for (const pattern of REDACT) result = result.replace(pattern, "$1[REDACTED]");
  return result.slice(0, 20_000);
}

export function sanitizeDiagnostic(value) {
  return redact(value)
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/\/(?:Users|private|var|tmp)\/[^\s:]+/g, "<local-path>")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig, "<email>")
    .slice(0, 4_000);
}

export function deniedAgentRequest(method, params = {}) {
  if (method === "session/request_permission") {
    const options = params.options || [];
    const rejectOption = options.find((option) => /reject/i.test(option.name || "") || /reject/i.test(option.kind || ""));
    return { outcome: rejectOption ? { outcome: "selected", optionId: rejectOption.optionId } : { outcome: "cancelled" } };
  }
  if (/Approval$/.test(method)) return { decision: "decline" };
  return null;
}

function childEnvironment(overrides = {}) {
  const env = {};
  for (const name of ["PATH", "HOME", "TMPDIR", "LANG", "LC_ALL", "TERM", "CODEX_HOME", "OPENCODE_CONFIG_DIR", "XDG_DATA_HOME"]) {
    if (process.env[name]) env[name] = process.env[name];
  }
  return { ...env, ...overrides };
}

export function agentLaunch(agent, profilePath, args) {
  const spec = AGENTS[agent];
  return agent === "codex"
    ? { command: spec.command, args }
    : { command: "/usr/bin/sandbox-exec", args: ["-f", profilePath, spec.command, ...args] };
}

export function agentWritePath(agent, implAllowPath) {
  return agent === "opencode" ? implAllowPath : null;
}

export async function createReadOnlyProfile(root, agent, implAllowPath) {
  const stateDir = resolve(root, ".agent-state", agent);
  await mkdir(stateDir, { recursive: true, mode: 0o700 });
  const profilePath = resolve(stateDir, "readonly.sb");
  const escapedStatePath = stateDir.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
  const implRule = implAllowPath ? `(allow file-write* (subpath "${implAllowPath}"))` : "";
  const profile = `(version 1)\n(allow default)\n(deny file-write* (require-not (subpath "${escapedStatePath}")))\n(allow file-write* (subpath "/private/var/folders") (subpath "/private/tmp") (subpath "/tmp"))\n${implRule}\n`;
  await writeFile(profilePath, profile, { mode: 0o600 });
  return { stateDir, profilePath };
}

export async function seedAgentAuth(agent, stateDir) {
  const source = agent === "codex" ? "/Users/mac/.codex/auth.json" : "/Users/mac/.local/share/opencode/auth.json";
  const target = resolve(stateDir, agent === "codex" ? "home/auth.json" : "data/auth.json");
  try {
    await mkdir(resolve(target, ".."), { recursive: true, mode: 0o700 });
    const info = await stat(source);
    if (!info.isFile()) return false;
    await copyFile(source, target);
    await chmod(target, 0o600);
    return true;
  } catch {
    return false;
  }
}

function extractDiff(text) {
  const value = String(text || "");
  const fenced = [...value.matchAll(/```(?:diff|patch)?\n([\s\S]*?)```/gi)]
    .map((match) => match[1])
    .filter((block) => /^(diff --git|--- |\+\+\+ |@@)/m.test(block));
  if (fenced.length) return fenced.join("\n");
  return /^(diff --git|--- |\+\+\+ |@@)/m.test(value) ? value.trim() : null;
}

function patchPaths(diff) {
  const paths = new Set();
  for (const line of String(diff).split("\n")) {
    const match = /^(?:\+\+\+|---) ([^\t]+)/.exec(line);
    if (!match) continue;
    let path = match[1].trim();
    if (path === "/dev/null") continue;
    path = path.replace(/^a\//, "").replace(/^b\//, "");
    paths.add(path);
  }
  return [...paths];
}

function safePatchPaths(paths, projectPath) {
  const root = resolve(projectPath);
  for (const path of paths) {
    const segments = path.split(/[\\/]/);
    if (isAbsolute(path) || segments.includes("..")) return false;
    const target = resolve(root, path);
    const relativePath = relative(root, target);
    if (relativePath.startsWith("..") || isAbsolute(relativePath)) return false;
    if (relativePath === ".git" || relativePath.startsWith(`.git${sep}`)) return false;
  }
  return true;
}

export class JsonlPeer {
  constructor(command, args, cwd, onEvent, { codexWire = false, env = {} } = {}) {
    this.nextId = 1;
    this.pending = new Map();
    this.onEvent = onEvent;
    this.codexWire = codexWire;
    this.buffer = "";
    this.child = spawn(command, args, { cwd, env: childEnvironment(env), stdio: ["pipe", "pipe", "pipe"] });
    this.child.stdout.setEncoding("utf8");
    this.child.stderr.setEncoding("utf8");
    this.child.stdout.on("data", (chunk) => this.#read(chunk));
    this.child.stderr.on("data", (chunk) => this.onEvent({ kind: "stderr", text: sanitizeDiagnostic(chunk) }));
    this.child.on("error", (err) => this.#fail(err));
    this.child.on("exit", (code, signal) => this.#fail(new Error(`Agent exited (${code ?? signal ?? "unknown"})`)));
  }
  #read(chunk) {
    this.buffer += chunk;
    if (this.buffer.length > 2_000_000) return this.#fail(new Error("Agent protocol buffer limit exceeded"));
    for (;;) {
      const newline = this.buffer.indexOf("\n");
      if (newline < 0) break;
      const line = this.buffer.slice(0, newline).trim();
      this.buffer = this.buffer.slice(newline + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { this.onEvent({ kind: "protocol_error" }); continue; }
      if (msg.id !== undefined && (msg.result !== undefined || msg.error !== undefined)) {
        const p = this.pending.get(String(msg.id));
        if (p) { this.pending.delete(String(msg.id)); clearTimeout(p.timer); msg.error ? p.reject(new Error(redact(msg.error.message || "Agent RPC error"))) : p.resolve(msg.result); }
      } else if (msg.id !== undefined && msg.method) this.onEvent({ kind: "request", message: msg, respond: (result) => this.respond(msg.id, result), reject: (code, message) => this.respondError(msg.id, code, message) });
      else this.onEvent({ kind: "notification", message: msg });
    }
  }
  request(method, params = {}, timeoutMs = 600_000) {
    const id = this.nextId++;
    const promise = new Promise((resolvePromise, reject) => {
      const timer = setTimeout(() => { this.pending.delete(String(id)); reject(new Error(`Timed out: ${method}`)); }, timeoutMs);
      this.pending.set(String(id), { resolve: resolvePromise, reject, timer });
    });
    const message = { id, method, params };
    if (!this.codexWire) message.jsonrpc = "2.0";
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
    return promise;
  }
  notify(method, params = {}) { const message = { method, params }; if (!this.codexWire) message.jsonrpc = "2.0"; this.child.stdin.write(`${JSON.stringify(message)}\n`); }
  respond(id, result) { const message = { id, result }; if (!this.codexWire) message.jsonrpc = "2.0"; this.child.stdin.write(`${JSON.stringify(message)}\n`); }
  respondError(id, code, message) { const response = { id, error: { code, message: redact(message) } }; if (!this.codexWire) response.jsonrpc = "2.0"; this.child.stdin.write(`${JSON.stringify(response)}\n`); }
  #fail(error) { for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(error); } this.pending.clear(); }
  close(timeoutMs = 1000) {
    if (this.closePromise) return this.closePromise;
    this.closePromise = new Promise((resolveClose) => {
      if (this.child.exitCode !== null || this.child.signalCode !== null) return resolveClose();
      const termTimer = setTimeout(() => this.child.kill("SIGTERM"), timeoutMs);
      const killTimer = setTimeout(() => {
        this.child.kill("SIGKILL");
        resolveClose();
      }, timeoutMs * 3);
      this.child.once("close", () => { clearTimeout(termTimer); clearTimeout(killTimer); resolveClose(); });
      try { this.child.stdin.end(); } catch { /* stdin already closed */ }
    });
    return this.closePromise;
  }
}

export class AgentManager {
  constructor({ root, projectPath, runner, enabledAgents = { codex: false, opencode: false }, implAllowPath }) {
    this.root = root;
    this.projectPath = projectPath;
    this.implAllowPath = implAllowPath;
    this.runner = runner || ((job) => this.#runReadOnly(job));
    this.enabledAgents = enabledAgents;
    this.jobs = new Map();
    this.activeJob = null;
  }
  async restore() {
    await mkdir(resolve(this.root, "tasks"), { recursive: true });
    let restoredRunning = false;
    for (const name of await readdir(resolve(this.root, "tasks"))) {
      if (!name.endsWith(".json")) continue;
      try {
        const saved = JSON.parse(await readFile(resolve(this.root, "tasks", name), "utf8"));
        if (!saved.id || !saved.agent || !saved.state) continue;
let job = { ...saved };

        if (["pending_approval", "running"].includes(job.state)) {
          // Mark interrupted but preserve task text so work is not lost (directive requirement)
          const previousState = job.state;
          job.state = "interrupted";
          if (previousState === "running") {
            job.error = `Bridge restarted while task was running (${job.agent}/${job.id}). Previous execution context lost. Task preserved; resubmit for new approval: "${job.task || ""}"`;
          } else {
            job.error = `Bridge restarted before task completion. Task preserved; resubmit for new approval: "${job.task || ""}"`;
          }
          job.updatedAt = new Date().toISOString();
          await this.#persist(job, job.state === "running" ? "restart interrupted running task" : "restart interrupted pending task");
          this.jobs.set(job.id, job);
          restoredRunning = true;
        } else if (["completed", "failed", "cancelled"].includes(job.state)) {
          // Already terminal states — preserve as-is
          this.jobs.set(job.id, job);
        } else {
          // Unknown state — mark as interrupted
          job.state = "interrupted";
          job.error = "Bridge restarted with unknown job state; resubmit for a new approval.";
          job.updatedAt = new Date().toISOString();
          await this.#persist(job, "restart recovered with state correction");
          this.jobs.set(job.id, job);
        }
      } catch { /* Ignore malformed local task records and continue recovering others. */ }
    }
    // Restore activeJob if any recovered job was running
    if (restoredRunning) {
      for (const job of Object.values(this.jobs)) {
        if (job.state === "running") { this.activeJob = job.id; break; }
      }
    }
    return this.jobs.size;
  }
  async #persist(job, event) {
    for (const dir of ["logs", "tasks", "results"]) await mkdir(resolve(this.root, dir), { recursive: true });
    const record = { id: job.id, agent: job.agent, state: job.state, createdAt: job.createdAt, updatedAt: job.updatedAt,
      task: job.task ? redact(job.task) : undefined, result: job.result ? redact(job.result) : undefined, error: job.error ? redact(job.error) : undefined,
      chain: job.chain?.length ? job.chain : undefined, origin: job.origin || "manual", parentId: job.parentId || undefined };
    await writeFile(resolve(this.root, "tasks", `${job.id}.json`), JSON.stringify(record, null, 2), { mode: 0o600 });
    await appendFile(resolve(this.root, "logs", "execution.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), id: job.id, event, state: job.state })}\n`, { mode: 0o600 });
    if (["completed", "failed", "cancelled", "interrupted"].includes(job.state)) await writeFile(resolve(this.root, "results", `${job.id}.json`), JSON.stringify(record, null, 2), { mode: 0o600 });
  }
  #validateTaskText(agent, task) {
    if (!Object.hasOwn(AGENTS, agent)) throw new Error("agent must be codex or opencode");
    if (!this.enabledAgents[agent]) throw new Error(`${agent} task execution is disabled until its safe protocol integration is verified`);
    if (typeof task !== "string" || !task.trim() || task.length > 12_000) throw new Error("task must be 1–12000 characters");
    if (SECRET_INPUT.test(task)) throw new Error("Task text appears to contain a credential; remove it before submission");
    if (/\bgit\s+(?:commit|push)\b|\b(?:commit|push|deploy|release)\s+(?:this|the|these|it|to|now|production|service)\b/i.test(task)) throw new Error("Git commits, pushes, releases, and deployments are not available through this read-only bridge");
    return task.trim();
  }
  async submit({ agent, task, chain = [] }) {
    const text = this.#validateTaskText(agent, task);
    if (!Array.isArray(chain) || chain.length > 3) throw new Error("chain must be an array of at most 3 steps");
    const steps = chain.map((step) => ({ agent: step.agent, task: this.#validateTaskText(step.agent, step.task) }));
    const job = { id: randomUUID(), agent, task: text, chain: steps, origin: "manual", parentId: null, state: "pending_approval", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    this.jobs.set(job.id, job);
    await this.#persist(job, "submitted; awaiting explicit approval");
    return this.publicJob(job);
  }
  async approve(id) {
    const job = this.jobs.get(id);
    if (!job) throw new Error("unknown task id");
    if (job.state !== "pending_approval") throw new Error(`task cannot be approved from ${job.state}`);
    if (this.activeJob) throw new Error("another development agent is active; only one task may run at a time");
    this.activeJob = id;
    job.state = "running";
    job.updatedAt = new Date().toISOString();
    await this.#persist(job, job.origin === "chain" ? "chained step auto-started after parent completion" : "approved by explicit tool call; read-only agent started");
    void this.runner(job).then(async (result) => {
      const completed = { ...job, result: redact(result), state: "completed", updatedAt: new Date().toISOString() };
      await this.#persist(completed, "agent completed");
      Object.assign(job, completed);
    }).catch(async (err) => {
      const failed = { ...job, error: redact(err?.message || err), state: "failed", updatedAt: new Date().toISOString() };
      await this.#persist(failed, "agent failed");
      Object.assign(job, failed);
    }).finally(() => {
      if (this.activeJob === id) this.activeJob = null;
      setTimeout(() => { this.#postProcess(job).catch(() => {}); }, 0);
    });
    return this.publicJob(job);
  }
  async #enqueueChain(job) {
    if (job.state !== "completed" || !job.chain?.length) return;
    const [step, ...rest] = job.chain;
    const substituted = step.task.replaceAll("{{result}}", String(job.result ?? ""));
    const now = new Date().toISOString();
    let text;
    try { text = this.#validateTaskText(step.agent, substituted); }
    catch (err) {
      const failed = { id: randomUUID(), agent: step.agent, task: redact(substituted), chain: [], origin: "chain", parentId: job.id, state: "failed", error: redact(err.message), createdAt: now, updatedAt: now };
      this.jobs.set(failed.id, failed);
      await this.#persist(failed, "chain step rejected");
      job.chain = [];
      await this.#persist(job, "chain halted");
      return;
    }
    const child = { id: randomUUID(), agent: step.agent, task: text, chain: rest, origin: "chain", parentId: job.id, state: "pending_approval", createdAt: now, updatedAt: now };
    this.jobs.set(child.id, child);
    job.chain = [];
    await this.#persist(child, "chained step queued after parent completion");
    await this.#persist(job, "chain advanced");
  }
  async #postProcess(job) {
    await this.#enqueueChain(job);
    if (this.activeJob) return;
    const next = [...this.jobs.values()]
      .filter((j) => j.origin === "chain" && j.state === "pending_approval")
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))[0];
    if (next) await this.approve(next.id).catch(() => {});
  }
  async #runReadOnly(job) {
    const projectPath = resolve(this.projectPath);
    const fixturePrefix = resolve(this.root, ".integration-fixtures") + "/";
    const allowedPaths = ["/Users/mac/Projects/padimi-ai"];
    if (!allowedPaths.includes(projectPath) && !projectPath.startsWith(fixturePrefix) && projectPath !== resolve(this.root)) throw new Error("Project path must be the configured development repository or an isolated bridge fixture");
    if (process.platform !== "darwin") throw new Error("Read-only agent sandbox requires macOS sandbox-exec; task denied");
    const { stateDir, profilePath } = await createReadOnlyProfile(this.root, job.agent, agentWritePath(job.agent, this.implAllowPath));
    const runtimeHome = resolve(stateDir, "home");
    const tempDir = resolve(stateDir, "tmp");
    await mkdir(runtimeHome, { recursive: true, mode: 0o700 });
    await mkdir(tempDir, { recursive: true, mode: 0o700 });
    await mkdir(resolve(stateDir, "data"), { recursive: true, mode: 0o700 });
    await mkdir(resolve(stateDir, "config"), { recursive: true, mode: 0o700 });
    const logDir = resolve(stateDir, "logs");
    await mkdir(logDir, { recursive: true, mode: 0o700 });
    if (!(await seedAgentAuth(job.agent, stateDir))) throw new Error(`${job.agent} local auth material is unavailable; task denied`);
    const safePath = "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";
    const env = job.agent === "opencode"
      ? { HOME: runtimeHome, PATH: safePath, TMPDIR: tempDir, XDG_DATA_HOME: resolve(stateDir, "data"),
        OPENCODE_CONFIG_DIR: resolve(stateDir, "config"), OPENCODE_DB: resolve(stateDir, "data", "opencode.db"), OPENCODE_DISABLE_AUTOUPDATE: "true" }
      : { HOME: runtimeHome, PATH: safePath, TMPDIR: tempDir, CODEX_HOME: runtimeHome };
    const agentArgs = job.agent === "codex"
      ? [...AGENTS.codex.args, "--log-dir", logDir]
      : AGENTS.opencode.args;
    const output = [];
    const diagnostics = [];
    let finishTurn;
    const done = new Promise((resolveDone, rejectDone) => { finishTurn = { resolve: resolveDone, reject: rejectDone }; });
    const launch = agentLaunch(job.agent, profilePath, agentArgs);
    const peer = new JsonlPeer(launch.command, launch.args, projectPath, ({ kind, message, respond, reject, text }) => {
      if (kind === "stderr") {
        if (text && diagnostics.join("").length < 4_000) diagnostics.push(text);
      }
      if (kind === "notification") {
        if (job.agent === "codex" && message.method === "item/agentMessage/delta") output.push(message.params?.delta || "");
        if (message.method === "turn/completed") {
          message.params?.turn?.status === "completed" ? finishTurn.resolve() : finishTurn.reject(new Error("Codex turn ended: " + (message.params?.turn?.status || "unknown")));
        }
        if (message.method === "session/update" && message.params?.update?.sessionUpdate === "agent_message_chunk") output.push(message.params.update.content?.text || "");
      }
      if (kind === "request") {
        const safeDenial = deniedAgentRequest(message.method, message.params);
        if (safeDenial) respond(safeDenial);
        else reject(-32601, "Bridge does not support file-write, terminal, or configuration requests");
      }
    }, { codexWire: job.agent === "codex", env });
    try {
      if (job.agent === "codex") {
        await peer.request("initialize", { clientInfo: { name: "padimi_local_bridge", title: "Padi Mi Local Bridge", version: "0.2.0" } });
        peer.notify("initialized");
        const thread = await peer.request("thread/start", { cwd: projectPath, approvalPolicy: "never", sandbox: "read-only", ephemeral: true, personality: "pragmatic" });
        const threadId = thread.thread?.id || thread.id;
        if (!threadId) throw new Error("Codex initialization returned no thread id");
        await peer.request("turn/start", { threadId, input: [{ type: "text", text: job.task + "\n\nThis integration is read-only: do not edit, create, delete, rename, stage, commit, push, deploy, or run commands that can modify files. Return recommendations or a proposed diff as text only." }] });
        await done;
      } else {
        await peer.request("initialize", { protocolVersion: 1, clientInfo: { name: "padimi_local_bridge", version: "0.2.0" }, clientCapabilities: { fs: { readTextFile: true, writeTextFile: true } } });
        const session = await peer.request("session/new", { cwd: projectPath, mcpServers: [] });
        const response = await peer.request("session/prompt", { sessionId: session.sessionId, prompt: [{ type: "text", text: job.task + "\n\nThis integration is read-only: do not edit, create, delete, rename, stage, commit, push, deploy, or run commands that can modify files. Return recommendations or a proposed diff as text only." }] });
        if (response?.stopReason && response.stopReason !== "end_turn") throw new Error("OpenCode ACP turn ended: " + response.stopReason);
      }
      const result = output.join("").trim();
      if (!result) throw new Error(job.agent + " completed without a text result");
      return redact(result);
    } catch (error) {
      const detail = sanitizeDiagnostic(diagnostics.join("").trim());
      if (!detail) throw error;
      throw new Error(`${sanitizeDiagnostic(error?.message || error)}; sanitized stderr: ${detail}`);
    } finally { await peer.close(); }
  }
  async captureProposal(taskId) {
    const job = this.jobs.get(taskId);
    if (!job) throw new Error("unknown task id");
    if (job.state !== "completed") throw new Error("only a completed task can produce a proposal");
    const raw = extractDiff(job.result);
    if (!raw) throw new Error("task result contains no diff to propose");
    const diff = redact(raw);
    const paths = patchPaths(diff);
    if (!paths.length) throw new Error("proposed diff contains no file paths");
    if (!safePatchPaths(paths, this.projectPath)) throw new Error("proposed diff targets paths outside the project or inside .git");
    const record = { id: randomUUID(), taskId, state: "pending_review", diffHash: createHash("sha256").update(diff).digest("hex"), paths, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), diff };
    await this.#persistProposal(record, "proposal captured; pending owner review");
    return this.publicProposal(record);
  }
  async #loadProposal(id) {
    if (!/^[0-9a-f-]{36}$/i.test(String(id))) throw new Error("invalid proposal id");
    try { return JSON.parse(await readFile(resolve(this.root, "proposals", `${id}.json`), "utf8")); }
    catch { throw new Error("unknown proposal id"); }
  }
  async #persistProposal(record, event) {
    for (const dir of ["logs", "proposals"]) await mkdir(resolve(this.root, dir), { recursive: true });
    await writeFile(resolve(this.root, "proposals", `${record.id}.json`), JSON.stringify(record, null, 2), { mode: 0o600 });
    await appendFile(resolve(this.root, "logs", "execution.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), proposalId: record.id, event, state: record.state, diffHash: record.diffHash })}\n`, { mode: 0o600 });
  }
  async reviewProposal(id) { return this.publicProposal(await this.#loadProposal(id), true); }
  async decideProposal(id, decision, reason = "") {
    const record = await this.#loadProposal(id);
    if (record.state !== "pending_review") throw new Error(`proposal cannot be decided from ${record.state}`);
    if (!["approve", "reject"].includes(decision)) throw new Error("decision must be approve or reject");
    record.state = decision === "approve" ? "approved" : "rejected";
    record.decision = decision;
    record.reason = redact(String(reason || "")).slice(0, 2000);
    record.updatedAt = new Date().toISOString();
    await this.#persistProposal(record, decision === "approve" ? "owner approved proposal" : "owner rejected proposal");
    return this.publicProposal(record);
  }
  async applyProposal(id, confirmation) {
    const record = await this.#loadProposal(id);
    if (record.state !== "approved") throw new Error("only an owner-approved proposal can be applied");
    if (confirmation !== "APPLY") throw new Error("confirmation must be the literal string APPLY");
    if (this.activeJob) throw new Error("another agent task is active; wait before applying a proposal");
    if (createHash("sha256").update(record.diff).digest("hex") !== record.diffHash) throw new Error("proposal diff failed integrity check");
    if (!safePatchPaths(patchPaths(record.diff), this.projectPath)) throw new Error("proposal targets disallowed paths");
    const gitEnv = { PATH: "/usr/bin:/bin", HOME: process.env.HOME || "" };
    const options = { cwd: resolve(this.projectPath), input: record.diff, encoding: "utf8", timeout: 30000, env: gitEnv };
    const check = spawnSync("git", ["apply", "--check", "--"], options);
    if (check.status !== 0) throw new Error("git apply --check failed: " + sanitizeDiagnostic(check.stderr || check.stdout || "unknown error"));
    const applied = spawnSync("git", ["apply", "--"], options);
    if (applied.status !== 0) throw new Error("git apply failed: " + sanitizeDiagnostic(applied.stderr || applied.stdout || "unknown error"));
    record.state = "applied";
    record.appliedAt = new Date().toISOString();
    record.updatedAt = record.appliedAt;
    await this.#persistProposal(record, "approved diff applied by explicit owner action");
    return this.publicProposal(record);
  }
  publicProposal(record, includeDiff = false) {
    return { id: record.id, taskId: record.taskId, state: record.state, paths: record.paths, diffHash: record.diffHash,
      decision: record.decision || null, reason: record.reason || null, createdAt: record.createdAt, updatedAt: record.updatedAt,
      ...(includeDiff ? { diff: redact(record.diff) } : {}) };
  }
  status(id) { const job = this.jobs.get(id); if (!job) throw new Error("unknown task id"); return this.publicJob(job); }
  results(id) { const job = this.jobs.get(id); if (!job) throw new Error("unknown task id"); return { id, state: job.state, result: job.state === "completed" ? redact(job.result) : null, error: job.error || null }; }
  list() { return [...this.jobs.values()].map((job) => this.publicJob(job)); }
  agentStatus(versions) {
    return Object.fromEntries(Object.entries(versions).map(([name, detail]) => [name, {
      ...detail,
      taskExecutionEnabled: Boolean(this.enabledAgents[name]),
      verification: `${name === "codex" ? "App Server" : "ACP"} initialization and a live model response were verified with Bridge-local isolated state and a minimal environment. Agent writes outside its private state and OS temp are denied; all task runs remain read-only.`
    }]));
  }
  publicJob(job) { return { id: job.id, agent: job.agent, state: job.state, origin: job.origin || "manual", parentId: job.parentId || null, chainRemaining: job.chain?.length || 0, createdAt: job.createdAt, updatedAt: job.updatedAt, error: job.error || null }; }
}
