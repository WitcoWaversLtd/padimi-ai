#!/usr/bin/env node
// Locate candidate tunnel runtime key files on disk.
// Prints paths and MASKED context only; never prints a secret value.
import { readdir, readFile, stat } from "node:fs/promises";
import { resolve, join } from "node:path";
import { homedir } from "node:os";

const home = homedir();
const roots = [
  home,
  resolve(home, "Projects"),
  resolve(home, "Documents"),
  resolve(home, "Downloads"),
  resolve(home, "Desktop"),
  resolve(home, ".config"),
  resolve(home, ".local"),
  resolve(home, ".codex"),
  resolve(home, "Library/Application Support"),
];
const skipDirs = new Set([
  "node_modules", ".git", ".npm", ".cache", "Caches", "Chrome", "Google", "com.openai.codex",
  "codex", "Telegram Desktop", "node_repl", "plugins", "skills", "dist", "bin", "lib", "vendor",
]);
const maxBytes = 2_000_000;
const pattern = /(CONTROL_PLANE_API_KEY|CONTROL_PLANE_API|tunnel[_-]?runtime|runtime[_-]?key|runtime\.key|sk-[A-Za-z0-9_-]{20,})/i;
const mask = (line) => line
  .replace(/sk-[A-Za-z0-9_-]{12,}/g, "sk-[REDACTED]")
  .replace(/(?:api[_-]?key|token|secret|password)\s*[:=]\s*["']?[^\s"',}]+/gi, "$1=[REDACTED]");

const seen = new Set();
const hits = [];
async function walk(dir, depth) {
  if (depth > 6 || hits.length > 200) return;
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    if (entry.name.startsWith(".") && entry.name !== ".env" && !entry.name.startsWith(".env")) {
      if (skipDirs.has(entry.name)) continue;
    }
    if (skipDirs.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (seen.has(path)) continue;
    seen.add(path);
    let info;
    try { info = await stat(path); } catch { continue; }
    if (info.isDirectory()) { await walk(path, depth + 1); continue; }
    if (!info.isFile() || info.size > maxBytes) continue;
    if (/\.(png|jpe?g|gif|pdf|zip|gz|sqlite|db|woff2?|dylib|node|exe|min\.js)$/i.test(entry.name)) continue;
    let text;
    try { text = await readFile(path, "utf8"); } catch { continue; }
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (pattern.test(lines[i])) {
        hits.push({ path, line: i + 1, text: mask(lines[i]).trim().slice(0, 160) });
        if (hits.length > 200) break;
      }
    }
  }
}
for (const root of roots) await walk(root, 0);
for (const hit of hits) console.log(`${hit.path}:${hit.line}: ${hit.text}`);
console.log(`\ntotal masked matches: ${hits.length}`);
