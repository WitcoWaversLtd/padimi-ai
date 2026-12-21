#!/usr/bin/env node
// Search ChatGPT/Codex app-local data for a tunnel runtime key reference.
// Prints paths + masked context only. Optional --install <file>:<line> copies
// the key from that line into ~/.config/tunnel-client/runtime.key (0600).
import { readdir, readFile, stat, writeFile, mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { homedir } from "node:os";

const home = homedir();
const roots = [
  resolve(home, "Library/Application Support/Codex"),
  resolve(home, "Library/Application Support/com.openai.codex"),
  resolve(home, "Library/Containers/com.openai.codex"),
  resolve(home, ".codex/sessions"),
];
const installArg = process.argv.indexOf("--install");
const installTarget = installArg !== -1 ? process.argv[installArg + 1] : null;
const maxBytes = 8_000_000;
const keyRe = /\bsk-[A-Za-z0-9_-]{20,}\b/g;
const contextRe = /(tunnel|CONTROL_PLANE|runtime[_-]?key|api[_-]?key)/i;

async function* walk(dir, depth = 0) {
  if (depth > 8) return;
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    let info;
    try { info = await stat(path); } catch { continue; }
    if (info.isDirectory()) { yield* walk(path, depth + 1); continue; }
    if (!info.isFile() || info.size > maxBytes) continue;
    if (/\.(sqlite|sqlite-wal|sqlite-shm|db|db-wal|png|jpg|gif|zip|gz|dylib|node)$/i.test(entry.name)) continue;
    yield path;
  }
}

function maskLine(line) {
  return line
    .replace(/\b(sk-[A-Za-z0-9_-]{20,})\b/g, (m) => `sk-[REDACTED:len=${m.length}]`)
    .replace(/\b(tok_[A-Za-z0-9_-]{20,})\b/g, "tok-[REDACTED]")
    .slice(0, 240);
}

const hits = [];
for (const root of roots) {
  for await (const path of walk(root)) {
    let text;
    try { text = await readFile(path, "utf8"); } catch { continue; }
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!keyRe.test(line)) { keyRe.lastIndex = 0; continue; }
      keyRe.lastIndex = 0;
      if (!contextRe.test(line)) continue;
      hits.push({ path, line: i + 1, context: maskLine(line), keys: [...line.matchAll(keyRe)].map((m) => m[0]) });
    }
  }
}
for (const hit of hits) console.log(`${hit.path}:${hit.line}: ${hit.context}`);
console.log(`\nmatches: ${hits.length}`);

if (installTarget) {
  const [file, lineNo] = installTarget.split(":");
  const hit = hits.find((h) => h.path === file && String(h.line) === lineNo);
  if (!hit) { console.error("target line not found in matches"); process.exit(1); }
  const secretDir = resolve(home, ".config/tunnel-client");
  const secretFile = resolve(secretDir, "runtime.key");
  await mkdir(secretDir, { recursive: true, mode: 0o700 });
  await writeFile(secretFile, `${hit.keys[0]}\n`, { mode: 0o600 });
  console.log(`installed key from ${file}:${lineNo} to ${secretFile} (value not printed)`);
}
