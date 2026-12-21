// Security Enforcement for Padi Mi
// Tenant-scoped permissions, cross-tenant access prevention, and sensitive action logging

export class SecurityEnforcement {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.auditLogs = new Map(); // tenantId -> array of audit entries
    this.tenantPermissions = new Map(); // tenantId -> permission map
    this.crossTenantBlocking = new Map(); //Tracks blocked cross-tenant operations
    this.executionLimitsEnforcer = new ExecutionLimitsEnforcer(dashboard);
    this.rateLimitsEnforcer = new RateLimitsEnforcer(dashboard);
  }

  // ============================================================
  // Tenant-Scoped Permission Enforcement
  // ============================================================

  /**
   * Enforce tenant-scoped permissions for agent operations
   * @param {string} agentId - Agent identifier
   * @param {string} operation - Operation being performed
   * @param {Object} context - Execution context
   * @returns {Object} Permission enforcement result
   */
  enforceAgentPermission(agentId, operation, context = {}) {
    const tenantId = context.tenantId || this.dashboard.config?.tenantId || 'unknown';
    const agentArch = this.dashboard.agentArchitecture;
    
    if (!agentArch) {
      return { allowed: false, reason: 'agent_architecture_not_configured' };
    }

    // Check agent permissions using the agent architecture
    const permissionCheck = agentArch.canAgentPerform(agentId, operation, tenantId, context);
    if (!permissionCheck.allowed) {
      this.logSecurityEvent('permission_denied', {
        agentId,
        operation,
        reason: permissionCheck.reason,
        tenantId,
        requiresApproval: permissionCheck.requiresApproval
      });
      return { allowed: false, reason: permissionCheck.reason, tenantId };
    }

    // Verify tenant scope is valid
    const tenantScopeCheck = this.verifyTenantScope(agentId, tenantId);
    if (!tenantScopeCheck.allowed) {
      this.logSecurityEvent('tenant_scope_violation', {
        agentId,
        operation,
        tenantId,
        details: tenantScopeCheck.details
      });
      return { allowed: false, reason: 'tenant_scope_mismatch', tenantId };
    }

    // Check for cross-tenant access prevention
    const crossTenantCheck = this.checkCrossTenantAccess(agentId, operation, tenantId);
    if (!crossTenantCheck.allowed) {
      this.logSecurityEvent('cross_tenant_access_blocked', {
        agentId,
        operation,
        tenantId,
        blockedBy: crossTenantCheck.blockedBy
      });
      return { allowed: false, reason: 'cross_tenant_access_blocked', tenantId };
    }

    // Check execution limits
    const executionLimit = this.executionLimitsEnforcer.checkLimit(agentId, operation);
    if (!executionLimit.allowed) {
      this.logSecurityEvent('execution_limit_exceeded', {
        agentId,
        operation,
        tenantId,
        limit: executionLimit.limit
      });
      return { allowed: false, reason: 'execution_limit_exceeded', limit: executionLimit.limit };
    }

    // Check rate limits
    const rateLimit = this.rateLimitsEnforcer.checkRate(agentId, operation);
    if (!rateLimit.allowed) {
      this.logSecurityEvent('rate_limit_exceeded', {
        agentId,
        operation,
        tenantId,
        limit: rateLimit.limit
      });
      return { allowed: false, reason: 'rate_limit_exceeded', limit: rateLimit.limit };
    }

    this.logSecurityEvent('permission_granted', {
      agentId,
      operation,
      tenantId,
      classification: permissionCheck.classification
    });

    return {
      allowed: true,
      tenantId,
      classification: permissionCheck.classification,
      reason: 'authorized'
    };
  }

  /**
   * Verify that an agent's tenant scopes include the target tenant
   * @param {string} agentId - Agent identifier
   * @param {string} targetTenant - Target tenant ID
   * @returns {Object} Verification result
   */
  verifyTenantScope(agentId, targetTenant) {
    const agent = this.dashboard.agents?.get(agentId);
    if (!agent) {
      return { allowed: false, reason: 'agent_not_configured', details: 'Agent not found' };
    }

    const agentScopes = agent.tenantScopes || [];
    const tenantHasScope = agentScopes.includes('all') || agentScopes.includes(targetTenant);

    return {
      allowed: tenantHasScope,
      reason: tenantHasScope ? null : 'tenant_not_in_scopes',
      details: {
        agentScopes,
        targetTenant,
        hasAllScope: agentScopes.includes('all')
      }
    };
  }

  /**
   * Check for cross-tenant access prevention
   * @param {string} agentId - Agent identifier
   * @param {string} operation - Operation being performed
   * @param {string} currentTenant - Current tenant ID
   * @returns {Object} Cross-tenant check result
   */
  checkCrossTenantAccess(agentId, operation, currentTenant) {
    // Check if this operation would access resources outside the agent's tenant
    const agent = this.dashboard.agents?.get(agentId);
    if (!agent) {
      return { allowed: false, reason: 'agent_not_configured', blockedBy: 'no_agent' };
    }

    // If agent has 'all' scope, they can access anything within their permitted operations
    if (agent.tenantScopes.includes('all')) {
      return { allowed: true, blockedBy: null };
    }

    // Otherwise, verify the operation stays within the agent's tenant scopes
    // This prevents agents from being used across tenant boundaries
    const permittedTenants = agent.tenantScopes || [];
    
    // If the current tenant is in the agent's permitted scopes, allow it
    if (permittedTenants.includes(currentTenant) || permittedTenants.includes('all')) {
      return { allowed: true, blockedBy: null };
    }

    // Block cross-tenant access
    return {
      allowed: false,
      reason: 'cross_tenant_access_not_permitted',
      blockedBy: 'tenant_scopes',
      details: {
        agentTenants: permittedTenants,
        currentTenant,
        operation
      }
    };
  }

  // ============================================================
  // Sensitive Action Logging
  // ============================================================

  /**
   * Log a security event with full context
   * @param {string} eventType - Type of security event
   * @param {Object} details - Event details
   * @param {string} tenantId - Tenant identifier (auto-detected if not provided)
   */
  logSecurityEvent(eventType, details = {}) {
    const tenantId = details.tenantId || this.dashboard.config?.tenantId || 'unknown';
    
    if (!this.auditLogs.has(tenantId)) {
      this.auditLogs.set(tenantId, []);
    }

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date().toISOString(),
      eventType,
      ...details
    };

    this.auditLogs.get(tenantId).push(entry);
    
    // Also log through the dashboard's audit system if available
    if (this.dashboard && this.dashboard.audit) {
      this.dashboard.audit(eventType, { ...details, tenantId });
    }
  }

  /**
   * Get audit history for a tenant
   * @param {string} tenantId - Tenant identifier
   * @returns {Array} Audit entries
   */
  getAuditHistory(tenantId) {
    return this.auditLogs.get(tenantId) || [];
  }

  /**
   * Get all audit logs across all tenants
   * @returns {Object} Map of tenantId -> audit entries
   */
  getAllAuditLogs() {
    const logs = {};
    for (const [tid, entries] of this.auditLogs) {
      logs[tid] = entries;
    }
    return logs;
  }

  /**
   * Check if an operation is sensitive and requires approval
   * @param {string} operation - Operation being performed
   * @param {string} tenantId - Tenant identifier
   * @returns {Object} Sensitivity check result
   */
  isSensitiveOperation(operation, tenantId) {
    const sensitiveOperations = [
      'write:financial_data',
      'admin:system_config',
      'delete:customer_data',
      'admin:employee_salary',
      'delete:ticket',
      'admin:project_budget',
      'write:customer_data'
    ];

    const isSensitive = sensitiveOperations.includes(operation);
    
    return {
      isSensitive,
      requiresApproval: isSensitive,
      sensitivityLevel: isSensitive ? 'high' : 'low'
    };
  }

  // ============================================================
  // Execution Validation
  // ============================================================

  /**
   * Full security validation for tool execution
   * @param {string} agentId - Agent identifier
   * @param {string} toolId - Tool identifier
   * @param {string} tenantId - Tenant identifier
   * @param {Object} args - Tool arguments
   * @param {Object} options - Execution options
   * @returns {Object} Full security validation result
   */
  validateToolExecution(agentId, toolId, tenantId, args, options = {}) {
    const checks = [];

    // 1. Check tenant permission
    const tenantCheck = this.enforceAgentPermission(agentId, `${toolId}:execute`, { tenantId });
    checks.push({ name: 'tenant_permission', result: tenantCheck });
    if (!tenantCheck.allowed) {
      return { valid: false, firstFailure: 'tenant_permission', reason: tenantCheck.reason };
    }

    // 2. Check if tool operation is sensitive
    const sensitivityCheck = this.isSensitiveOperation(`${toolId}:execute`, tenantId);
    checks.push({ name: 'sensitivity', result: sensitivityCheck });
    if (sensitivityCheck.isSensitive && !options.approvalGranted) {
      return { 
        valid: false, 
        firstFailure: 'sensitivity_approval_required', 
        reason: 'Sensitive operation requires approval',
        requiresApproval: true 
      };
    }

    // 3. Check cross-tenant access
    const crossTenantCheck = this.checkCrossTenantAccess(agentId, `${toolId}:execute`, tenantId);
    checks.push({ name: 'cross_tenant', result: crossTenantCheck });
    if (!crossTenantCheck.allowed) {
      return { valid: false, firstFailure: 'cross_tenant', reason: crossTenantCheck.reason };
    }

    // 4. Check execution limits
    const executionLimit = this.executionLimitsEnforcer.checkLimit(agentId, `${toolId}:execute`);
    checks.push({ name: 'execution_limit', result: executionLimit });
    if (!executionLimit.allowed) {
      return { valid: false, firstFailure: 'execution_limit', reason: executionLimit.reason };
    }

    // 5. Check rate limits
    const rateLimit = this.rateLimitsEnforcer.checkRate(agentId, `${toolId}:execute`);
    checks.push({ name: 'rate_limit', result: rateLimit });
    if (!rateLimit.allowed) {
      return { valid: false, firstFailure: 'rate_limit', reason: rateLimit.reason };
    }

    return {
      valid: checks.every(c => c.result.allowed),
      checks,
      approved: options.approvalGranted === true
    };
  }

  // ============================================================
  // Persistence and Reporting
  // ============================================================

  /**
   * Export security state for persistence
   * @returns {Object} Security state
   */
  exportState() {
    return {
      tenantPermissions: Object.fromEntries(this.tenantPermissions),
      auditLogs: this.getAllAuditLogs(),
      crossTenantBlocking: Object.fromEntries(this.crossTenantBlocking)
    };
  }

  /**
   * Import security state for restoration
   * @param {Object} state - Security state to import
   */
  importState(state) {
    if (state.tenantPermissions) {
      this.tenantPermissions = new Map(Object.entries(state.tenantPermissions));
    }
    if (state.auditLogs) {
      for (const [tid, entries] of Object.entries(state.auditLogs)) {
        if (!this.auditLogs.has(tid)) this.auditLogs.set(tid, []);
        this.auditLogs.get(tid).push(...entries);
      }
    }
    if (state.crossTenantBlocking) {
      this.crossTenantBlocking = new Map(Object.entries(state.crossTenantBlocking));
    }
  }
}

// ============================================================
// Execution Limits Enforcer
// ============================================================

class ExecutionLimitsEnforcer {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.limits = new Map(); // agentId -> { count, window, maxOperations }
  }

  checkLimit(agentId, operation) {
    const limits = this.limits.get(agentId);
    if (!limits) return { allowed: true, limit: null };

    const now = new Date().getTime();
    const window = limits.window || 86400000; // 24 hours default

    if (!limits.count) {
      limits.count = 1;
      limits.firstRequest = now;
      limits.maxOperations = limits.maxOperations || 1000;
      return { allowed: true, limit: null };
    }

    if (now - limits.firstRequest > window) {
      limits.count = 1;
      limits.firstRequest = now;
      limits.maxOperations = limits.maxOperations || 1000;
      return { allowed: true, limit: null };
    }

    limits.count++;
    if (limits.count > limits.maxOperations) {
      return { allowed: false, limit: { max: limits.maxOperations, window } };
    }

    return { allowed: true, limit: null };
  }
}

// ============================================================
// Rate Limits Enforcer
// ============================================================

class RateLimitsEnforcer {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.limits = new Map(); // agentId -> { calls, window, maxCalls }
  }

  checkRate(agentId, operation) {
    const limits = this.limits.get(agentId);
    if (!limits) return { allowed: true, limit: null };

    const now = new Date().getTime();
    const window = limits.window || 60000; // 1 minute default

    if (!limits.calls) {
      limits.calls = 1;
      limits.firstCall = now;
      limits.maxCalls = limits.maxCalls || 100;
      return { allowed: true, limit: null };
    }

    if (now - limits.firstCall > window) {
      limits.calls = 1;
      limits.firstCall = now;
      limits.maxCalls = limits.maxCalls || 100;
      return { allowed: true, limit: null };
    }

    limits.calls++;
    if (limits.calls > limits.maxCalls) {
      return { allowed: false, limit: { max: limits.maxCalls, window } };
    }

    return { allowed: true, limit: null };
  }
}
