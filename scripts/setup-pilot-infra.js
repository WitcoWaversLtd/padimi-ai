import Database from "better-sqlite3";
const db = new Database("database.sqlite");

// Set pilot environment for existing tenants
db.prepare("UPDATE tenants SET pilot_environment = 'pilot' WHERE pilot_environment IS NULL").run();
console.log("Set pilot environment");

// Verify
const updatedTenants = db.prepare("SELECT * FROM tenants").all();
console.log("Updated tenants:");
for (const t of updatedTenants) {
  console.log("  " + t.tenant_id + ": " + t.name + " - " + t.industry + " - pilot_env:" + (t.pilot_environment || "none") + " - admin:" + (t.pilot_administrator || "none"));
}

// Create pilot_configurations table
db.exec(`CREATE TABLE IF NOT EXISTS pilot_configurations (
  config_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  business_model TEXT NOT NULL,
  configuration TEXT DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
)`);
console.log("pilot_configurations table created");

// Insert pilot configurations for each business model (5 models x 3 tenants = 15 configs)
const now = new Date().toISOString();
const businessModels = ["service", "retail", "consulting", "manufacturing", "technology"];

for (const tid of ["tenant-001", "tenant-002", "tenant-003"]) {
  for (const model of businessModels) {
    const configId = "pilot-config-" + model + "-" + tid;
    db.prepare("INSERT INTO pilot_configurations (config_id, tenant_id, business_model, configuration, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(
      configId, tid, model, "{}", now, now);
  }
}
console.log("Inserted pilot configurations for " + businessModels.length * 3 + " business model/tenant combinations");

// List all pilot configs
const configs = db.prepare("SELECT * FROM pilot_configurations").all();
console.log("Pilot configurations:");
for (const c of configs) {
  console.log("  " + c.config_id + ": " + c.business_model + " for " + c.tenant_id);
}

console.log("\nPilot infrastructure setup complete!");
db.close();