import Database from "better-sqlite3";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";

const dbPath = resolve(process.cwd(), "database.sqlite");
const db = new Database(dbPath);

async function backupDatabase() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = resolve(process.cwd(), `database-backup-${timestamp}.sql`);
  
  const tables = db.pragma('table_list').map(t => t.name).filter(t => !t.startsWith('sqlite'));
  
  let output = `-- Padi Mi Database Backup\n`;
  output += `-- Generated: ${new Date().toISOString()}\n`;
  output += `-- Tables: ${tables.join(", ")}\n\n`;
  
  for (const table of tables) {
    try {
      const schemaStmt = db.prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='${table}'`);
      const schemaRow = schemaStmt.get();
      if (schemaRow && schemaRow.sql) {
        output += `--\n-- Table: ${table}\n--\n`;
        output += schemaRow.sql + ";\n\n";
      }
      const data = db.prepare(`SELECT * FROM ${table}`).all();
      for (const row of data) {
        const cols = Object.keys(row);
        const values = cols.map(k => {
          const v = row[k];
          if (v === null) return "NULL";
          if (typeof v === "boolean") return v ? "1" : "0";
          if (typeof v === "object") return JSON.stringify(v);
          return `"${v}"`.replace(/"/g, '\\"');
        });
        output += `INSERT INTO ${table} (${cols.join(",")}) VALUES (${values.join(",")});\n`;
      }
    } catch (e) {
      output += `-- Error backing up table ${table}: ${e.message}\n`;
    }
  }
  
  await writeFile(backupPath, output);
  console.log(`Backup created: ${backupPath}`);
  console.log(`Tables backed up: ${tables.length}`);
}

async function restoreDatabase(backupPath) {
  const backupContent = await import('fs').then(mod => mod.readFile(backupPath, 'utf8'));
  const statements = backupContent.split(';');
  for (const stmt of statements) {
    const trimmed = stmt.trim();
    if (trimmed.length > 0 && !trimmed.startsWith('--')) {
      try {
        db.exec(stmt);
      } catch (e) {
        console.error(`Error executing: ${stmt.substring(0, 50)}...`, e.message);
      }
    }
  }
  console.log(`Database restored from: ${backupPath}`);
}

await backupDatabase();
