import Database from "better-sqlite3";
const db = new Database("database.sqlite");

// 1. Add roles and permissions for tenant-002 and tenant-003
const now = new Date().toISOString();

// tenant-002 roles and permissions
db.prepare("INSERT OR IGNORE INTO roles (role_id, role_name, tenant_id) VALUES (?, ?, ?)").run("role-analyst-002", "Analyst", "tenant-002");
db.prepare("INSERT OR IGNORE INTO roles (role_id, role_name, tenant_id) VALUES (?, ?, ?)").run("role-viewer-002", "Viewer", "tenant-002");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-002", "read-access", "[]");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-002", "write-access", "[]");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-002", "data-export", "[]");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-002", "reporting", "[]");

// tenant-003 roles and permissions
db.prepare("INSERT OR IGNORE INTO roles (role_id, role_name, tenant_id) VALUES (?, ?, ?)").run("role-creative-003", "Creative Director", "tenant-003");
db.prepare("INSERT OR IGNORE INTO roles (role_id, role_name, tenant_id) VALUES (?, ?, ?)").run("role-account-003", "Account Executive", "tenant-003");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-003", "read-access", "[]");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-003", "write-access", "[]");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-003", "data-export", "[]");
db.prepare("INSERT OR IGNORE INTO permissions (tenant_id, permission_name, actions) VALUES (?, ?, ?)").run("tenant-003", "reporting", "[]");

// Create employees for tenant-002
db.prepare("INSERT OR IGNORE INTO employees (employee_id, employee_name, role_id, tenant_id) VALUES (?, ?, ?, ?)").run("emp-analyst-002", "Analyst Employee", "role-analyst-002", "tenant-002");
db.prepare("INSERT OR IGNORE INTO employees (employee_id, employee_name, role_id, tenant_id) VALUES (?, ?, ?, ?)").run("emp-viewer-002", "Viewer Employee", "role-viewer-002", "tenant-002");

// Create employees for tenant-003
db.prepare("INSERT OR IGNORE INTO employees (employee_id, employee_name, role_id, tenant_id) VALUES (?, ?, ?, ?)").run("emp-creative-003", "Creative Employee", "role-creative-003", "tenant-003");
db.prepare("INSERT OR IGNORE INTO employees (employee_id, employee_name, role_id, tenant_id) VALUES (?, ?, ?, ?)").run("emp-acc-003", "Account Employee", "role-account-003", "tenant-003");

// Verify
const r2 = db.prepare("SELECT count(*) as cnt FROM roles WHERE tenant_id = ?").get("tenant-002").cnt;
const r3 = db.prepare("SELECT count(*) as cnt FROM roles WHERE tenant_id = ?").get("tenant-003").cnt;
const e2 = db.prepare("SELECT count(*) as cnt FROM employees WHERE tenant_id = ?").get("tenant-002").cnt;
const e3 = db.prepare("SELECT count(*) as cnt FROM employees WHERE tenant_id = ?").get("tenant-003").cnt;
console.log("tenant-002 roles:", r2, "employees:", e2);
console.log("tenant-003 roles:", r3, "employees:", e3);

// 2. Create financial_records table
db.exec("CREATE TABLE IF NOT EXISTS financial_records (record_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, type TEXT NOT NULL, amount INTEGER, currency TEXT NOT NULL, description TEXT, period_start TEXT NOT NULL, period_end TEXT NOT NULL, created_at TEXT NOT NULL, FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id))");
console.log("financial_records table created");

// 3. Create operational_records table
db.exec("CREATE TABLE IF NOT EXISTS operational_records (record_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, category TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', details TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id))");
console.log("operational_records table created");

// 4. Create connector configurations for all tenants and business models
const businessModels = ["service", "retail", "consulting", "manufacturing", "technology"];
for (const tid of ["tenant-001", "tenant-002", "tenant-003"]) {
  for (const model of businessModels) {
    const connId = "conn-" + model + "-" + tid;
    db.prepare("INSERT OR IGNORE INTO connectors (connector_id, name, type, tenant_id) VALUES (?, ?, ?, ?)").run(connId, model.charAt(0).toUpperCase() + model.slice(1) + " " + tid + " Connector", model, tid);
  }
}
const connectorCheck = db.prepare("SELECT count(*) as cnt FROM connectors WHERE tenant_id = ?").get("tenant-001").cnt;
console.log("Connectors for tenant-001:", connectorCheck);

const allConnectors = db.prepare("SELECT count(*) as cnt FROM connectors").get().cnt;
console.log("Total connectors:", allConnectors);

// Verify financial records sample insert
const finNow = new Date().toISOString();
db.prepare("INSERT OR IGNORE INTO financial_records (record_id, tenant_id, type, amount, currency, description, period_start, period_end, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
  "fin-001", "tenant-001", "revenue", 100000, "USD", "Q4 2026 revenue", finNow.substring(0,7) + "-01", finNow.substring(0,7) + "-31", finNow);
const finCheck = db.prepare("SELECT count(*) as cnt FROM financial_records WHERE tenant_id = ?").get("tenant-001").cnt;
console.log("Financial records for tenant-001:", finCheck);

// Verify operational records sample insert
const opNow = new Date().toISOString();
db.prepare("INSERT OR IGNORE INTO operational_records (record_id, tenant_id, category, title, status, details, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
  "op-001", "tenant-001", "project", "Pilot Project", "active", "Initial pilot project setup", opNow.substring(0,10), opNow.substring(0,10));
const opCheck = db.prepare("SELECT count(*) as cnt FROM operational_records WHERE tenant_id = ?").get("tenant-001").cnt;
console.log("Operational records for tenant-001:", opCheck);

console.log("\nGap fixes applied successfully!");
db.close();