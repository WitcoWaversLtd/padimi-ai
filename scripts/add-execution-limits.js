const Database = require('better-sqlite3');
const db = new Database('database.sqlite');

// Add execution_limits table
const sql = `
CREATE TABLE IF NOT EXISTS execution_limits (
  agent_id TEXT NOT NULL,
  maxOperations INTEGER DEFAULT 1000,
  window INTEGER DEFAULT 86400000,
  cnt INTEGER DEFAULT 0,
  first_request INTEGER,
  PRIMARY KEY (agent_id),
  FOREIGN KEY (agent_id) REFERENCES agents(agent_id)
)`;

try {
  db.exec(sql);
  console.log('execution_limits table created successfully');
} catch (e) {
  console.error('Error creating table:', e.message);
}

db.close();
