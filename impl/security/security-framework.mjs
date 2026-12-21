// Security Framework Module for Padi Mi
// Audit logging, tenant isolation, and permission enforcement

export class SecurityFramework {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.auditLogs = new Map(); // tenantId -> array of audit entries
    this.isolationDomains = new Map(); // tenantId -> isolation config
    this.permissionEnforcer = new PermissionEnforcer();
  }

  // Audit logging - complete trail for all operations
  logOperation(operation, details = {}, tenantId = this.dashboard.config.tenantId) {
    if (!this.auditLogs.has(tenantId)) {
      this.auditLogs.set(tenantId, []);
    }
    
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date().toISOString(),
      operation,
      details,
      tenantId
    };
    
    this.auditLogs.get(tenantId).push(entry);
    this.dashboard.audit(operation, details);
    return entry;
  }

  // Get audit history for a tenant
  getAuditHistory(tenantId) {
    return this.auditLogs.get(tenantId) || [];
  }

  // Tenant isolation enforcement
  enforceIsolation(tenantId, operation, resourceId) {
    const isolationDomain = this.isolationDomains.get(tenantId);
    if (!isolationDomain) {
      // Default: tenant can only access its own resources
      return { allowed: resourceId.startsWith(`tenant-${tenantId}`) || resourceId.startsWith(`business-${tenantId}`) };
    }
    
    return isolationDomain.check(operation, resourceId);
  }

  // Set isolation configuration for a tenant
  setIsolationConfig(tenantId, config) {
    this.isolationDomains.set(tenantId, config);
    this.audit(`isolation_configured`, { tenantId, config });
  }

  // Permission enforcement
  checkPermission(tenantId, userId, operation, resourceId) {
    return this.permissionEnforcer.check({
      tenantId,
      userId,
      operation,
      resourceId
    });
  }

  // Get all audit logs across tenants
  getAllAuditLogs() {
    const logs = {};
    for (const [tid, entries] of this.auditLogs) {
      logs[tid] = entries;
    }
    return logs;
  }

  // Get specific tenant's audit log entry by ID
  getAuditEntry(tenantId, entryId) {
    const entries = this.auditLogs.get(tenantId);
    return entries.find(entry => entry.id === entryId) || null;
  }
}

// Permission enforcer - validates RBAC with tenant scoping
class PermissionEnforcer {
  check({ tenantId, userId, operation, resourceId }) {
    // Default permission check - in production would consult RBAC system
    const tenantHasAccess = !!this.tenantHasAccess(tenantId, resourceId);
    
    return {
      allowed: tenantHasAccess,
      tenantId,
      operation,
      resourceId,
      granted: tenantHasAccess,
      timestamp: new Date().toISOString()
    });
  }

  tenantHasAccess(tenantId, resourceId) {
    // Default implementation: tenant resources prefixed with tenant ID
    // Business resources prefixed with business ID
    return resourceId?.startsWith(`tenant-${tenantId}`) || 
           resourceId?.startsWith(`business-${tenantId}`) ||
           resourceId?.startsWith(`company-${tenantId}`) ||
           resourceId?.startsWith(`brand-${tenantId}`) ||
           resourceId?.startsWith(`branch-${tenantId}`);
  }
