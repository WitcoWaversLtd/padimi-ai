import Database from "better-sqlite3";
import { resolve } from "node:path";

const dbPath = resolve(process.cwd(), "database.sqlite");
const database = new Database(dbPath);

// Enable WAL mode for better concurrency
database.pragma("journal_mode = WAL");
database.pragma("synchronous = NORMAL");

// Helper function to execute a prepared statement
const execStmt = (stmt, ...params) => {
  try {
    return stmt.run(...params);
  } catch (error) {
    console.error("Database exec error:", error.message);
    return null;
  }
};

// Helper function to query a prepared statement
const queryStmt = (stmt, ...params) => {
  try {
    return stmt.all(...params);
  } catch (error) {
    console.error("Database query error:", error.message);
    return [];
  }
};

// Helper function to prepare a statement
const prepareStmt = (sql) => {
  try {
    return database.prepare(sql);
  } catch (error) {
    console.error("Database prepare error:", error.message);
    return null;
  }
};

// ============ TENANT MODELS ============

// Create tenant
const createTenant = (tenantId, name, industry) => {
  const stmt = prepareStmt(
    "INSERT OR IGNORE INTO tenants (tenant_id, name, industry, created_at) VALUES (?, ?, ?, ?)"
  );
  if (!stmt) return false;
  const result = execStmt(stmt, tenantId, name, industry, new Date().toISOString());
  return result !== null;
};

// Get tenant by ID
const getTenant = (tenantId) => {
  const stmt = prepareStmt("SELECT * FROM tenants WHERE tenant_id = ?");
  if (!stmt) return null;
  const rows = queryStmt(stmt, tenantId);
  return rows.length > 0 ? { id: rows[0].tenant_id, name: rows[0].name, industry: rows[0].industry, createdAt: rows[0].created_at } : null;
};

// Get all tenants
const getAllTenants = () => {
  const stmt = prepareStmt("SELECT * FROM tenants");
  if (!stmt) return [];
  const rows = queryStmt(stmt);
  return rows.map((row) => ({ id: row.tenant_id, name: row.name, industry: row.industry, createdAt: row.created_at }));
};

// ============ SUBSIDIARY MODELS ============

// Create subsidiary
const createSubsidiary = (tenantId, subsidiaryId, subsidiaryName) => {
  const stmt = prepareStmt(
    "INSERT OR IGNORE INTO subsidiaries (tenant_id, subsidiary_id, subsidiary_name, created_at) VALUES (?, ?, ?, ?)"
  );
  if (!stmt) return false;
  const result = execStmt(stmt, tenantId, subsidiaryId, subsidiaryName, new Date().toISOString());
  return result !== null;
};

// Get subsidiaries for a tenant
const getSubsidiariesByTenant = (tenantId) => {
  const stmt = prepareStmt("SELECT * FROM subsidiaries WHERE tenant_id = ?");
  if (!stmt) return [];
  const rows = queryStmt(stmt, tenantId);
  return rows.map((row) => ({ id: row.subsidiary_id, name: row.subsidiary_name, tenantId: row.tenant_id, createdAt: row.created_at }));
};

// ============ BRAND MODELS ============

// Create brand
const createBrand = (tenantId, brandId, brandName) => {
  const stmt = prepareStmt(
    "INSERT OR IGNORE INTO brands (tenant_id, brand_id, brand_name, created_at) VALUES (?, ?, ?, ?)"
  );
  if (!stmt) return false;
  const result = execStmt(stmt, tenantId, brandId, brandName, new Date().toISOString());
  return result !== null;
};

// Get brands for a tenant
const getBrandsByTenant = (tenantId) => {
  const stmt = prepareStmt("SELECT * FROM brands WHERE tenant_id = ?");
  if (!stmt) return [];
  const rows = queryStmt(stmt, tenantId);
  return rows.map((row) => ({ id: row.brand_id, name: row.brand_name, tenantId: row.tenant_id, createdAt: row.created_at }));
};

// ============ BRANCH MODELS ============

// Create branch
const createBranch = (tenantId, companyId, branchId, branchName) => {
  const stmt = prepareStmt(
    "INSERT OR IGNORE INTO branches (tenant_id, company_id, branch_id, branch_name, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  if (!stmt) return false;
  const result = execStmt(stmt, tenantId, companyId, branchId, branchName, new Date().toISOString());
  return result !== null;
};

// Get branches for a tenant
const getBranchesByTenant = (tenantId) => {
  const stmt = prepareStmt("SELECT * FROM branches WHERE tenant_id = ?");
  if (!stmt) return [];
  const rows = queryStmt(stmt, tenantId);
  return rows.map((row) => ({ id: row.branch_id, name: row.branch_name, companyId: row.company_id, tenantId: row.tenant_id, createdAt: row.created_at }));
};

// ============ ROLE MODELS ============

// Create role
const createRole = (tenantId, roleId, roleName, permissions = []) => {
  const stmt = prepareStmt(
    "INSERT OR IGNORE INTO roles (tenant_id, role_id, role_name, permissions, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  if (!stmt) return false;
  const result = execStmt(stmt, tenantId, roleId, roleName, JSON.stringify(permissions), new Date().toISOString());
  return result !== null;
};

// Get roles for a tenant
const getRolesByTenant = (tenantId) => {
  const stmt = prepareStmt("SELECT * FROM roles WHERE tenant_id = ?");
  if (!stmt) return [];
  const rows = queryStmt(stmt, tenantId);
  return rows.map((row) => ({ id: row.role_id, name: row.role_name, permissions: row.permissions ? JSON.parse(row.permissions) : [], tenantId: row.tenant_id, createdAt: row.created_at }));
};

// ============ PERMISSION MODELS ============

// Create permission
const createPermission = (tenantId, permissionId, permissionName, actions = []) => {
  const stmt = prepareStmt(
    "INSERT OR IGNORE INTO permissions (tenant_id, permission_id, permission_name, actions, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  if (!stmt) return false;
  const result = execStmt(stmt, tenantId, permissionId, permissionName, JSON.stringify(actions), new Date().toISOString());
  return result !== null;
};

// Get permissions for a tenant
const getPermissionsByTenant = (tenantId) => {
  const stmt = prepareStmt("SELECT * FROM permissions WHERE tenant_id = ?");
  if (!stmt) return [];
  const rows = queryStmt(stmt, tenantId);
  return rows.map((row) => ({ id: row.permission_id, name: row.permission_name, actions: row.actions ? JSON.parse(row.actions) : [], tenantId: row.tenant_id, createdAt: row.created_at }));
};

// ============ EMPLOYEE MODELS ============

// Create employee
const createEmployee = (tenantId, employeeId, employeeName, roleId) => {
  const stmt = prepareStmt(
    "INSERT OR IGNORE INTO employees (tenant_id, employee_id, employee_name, role_id, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  if (!stmt) return false;
  const result = execStmt(stmt, tenantId, employeeId, employeeName, roleId, new Date().toISOString());
  return result !== null;
};

// Get employees for a tenant
const getEmployeesByTenant = (tenantId) => {
  const stmt = prepareStmt("SELECT * FROM employees WHERE tenant_id = ?");
  if (!stmt) return [];
  const rows = queryStmt(stmt, tenantId);
  return rows.map((row) => ({ id: row.employee_id, name: row.employee_name, roleId: row.role_id, tenantId: row.tenant_id, createdAt: row.created_at }));
};

// ============ INITIALIZATION ============

// Create tables if they don't exist
const initializeTables = () => {
  const tables = [
    // Tenants table
    `CREATE TABLE IF NOT EXISTS tenants (
      tenant_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      industry TEXT DEFAULT 'general',
      created_at TEXT NOT NULL
    )`,

    // Subsidiaries table
    `CREATE TABLE IF NOT EXISTS subsidiaries (
      subsidiary_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      subsidiary_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
    )`,

    // Brands table
    `CREATE TABLE IF NOT EXISTS brands (
      brand_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
    )`,

    // Branches table
    `CREATE TABLE IF NOT EXISTS branches (
      branch_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      company_id TEXT NOT NULL,
      branch_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
    )`,

    // Roles table
    `CREATE TABLE IF NOT EXISTS roles (
      role_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      role_name TEXT NOT NULL,
      permissions TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
    )`,

    // Permissions table
    `CREATE TABLE IF NOT EXISTS permissions (
      permission_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      permission_name TEXT NOT NULL,
      actions TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
    )`,

    // Employees table
    `CREATE TABLE IF NOT EXISTS employees (
      employee_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      role_id TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
      FOREIGN KEY (role_id) REFERENCES roles(role_id)
    )`,
  ];

  tables.forEach((sql) => database.exec(sql));
};

// Initialize the database on module import
initializeTables();

// Export all functions
export {
  createTenant,
  getTenant,
  getAllTenants,
  createSubsidiary,
  getSubsidiariesByTenant,
  createBrand,
  getBrandsByTenant,
  createBranch,
  getBranchesByTenant,
  createRole,
  getRolesByTenant,
  createPermission,
  getPermissionsByTenant,
  createEmployee,
  getEmployeesByTenant,
  database,
};