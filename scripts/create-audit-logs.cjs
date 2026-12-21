const Database = require('better-sqlite3');
const db = new Database('database.sqlite');

db.exec(`
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  eventType TEXT NOT NULL,
  tenantId TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL
)`);
console.log('audit_logs table created with tenantId column');
db.close();
