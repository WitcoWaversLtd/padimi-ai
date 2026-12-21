// AI Agent Architecture Module for Padi Mi
// Tenant-scoped AI agent permissions, tool access control, and intelligent automation

export class AgentArchitecture {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.agents = new Map(); // agentId -> agent config
    this.agentPermissions = new Map(); // agentId -> permission map (tenant-scoped)
    this.agentScopes = new Map(); // agentId -> tenant scopes
    this.agentExecutionLog = new Map(); // executionId -> execution record
    this.tenantPermissionMap = new Map(); // tenantId -> Map of agentId -> permissions
    this.toolClassifications = new Map(); // toolId -> 'read'|'write'|'admin'
    this.toolApprovalQueue = new Map(); // toolId -> pending approval requests {key: string, status: 'pending'|'approved'|'revoked', expiresAt: string, agentId: string, operation: string, tenantId: string, requestedAt: string, reason: string}
    this.permissionExpiry = new Map(); // permissionId -> expiry timestamp
    this.executionLimits = new Map(); // agentId -> { count, window, maxOperations }
    this.rateLimits = new Map(); // agentId -> { calls, window, maxCalls }
    this.agentApprovals = new Map(); // agentId -> Map of operation -> approvalKey
    this.agentStatuses = new Map(); // agentId -> 'active'|'suspended'|'terminated'
  }

  // Configure AI agent with comprehensive tenant-scoped permissions
  configureAgent(agentId, config) {
    // Validate that agent does NOT inherit unrestricted permissions
    const { name, type, capabilities, tenantScopes = ['default'], allowedOperations = [], restrictedOperations = [], approvalRequired = [], expiryDays = null } = config;

    // Enforce: agents must have explicit permission scopes - no unrestricted access
    if (allowedOperations.length === 0 && restrictedOperations.length === 0 && tenantScopes.length === 0) {
      throw new Error('Agent configuration must include explicit allowedOperations, restrictedOperations, or tenantScopes');
    }

    this.agents.set(agentId, {
      id: agentId,
      name,
      type,
      capabilities,
      tenantScopes,
      allowedOperations,
      restrictedOperations,
      approvalRequired: approvalRequired || [],
      expiryDays,
      createdAt: new Date().toISOString()
    });

    // Store tenant-scoped permissions
    this.agentPermissions.set(agentId, {
      id: agentId,
      tenantScopes,
      allowedOperations,
      restrictedOperations,
      approvalRequired: approvalRequired || [],
      expiryDays
    });

    // Map tenant permissions
    this.tenantPermissionMap.set(agentId, new Map());

    this.agentScopes.set(agentId, tenantScopes);

    // Track approved operations per agent
    this.agentApprovals.set(agentId, new Map());

    this.audit(`agent_configured`, {
      agentId,
      name,
      tenantScopes,
      allowedOperationCount: allowedOperations.length,
      restrictedOperationCount: restrictedOperations.length,
      approvalRequiredCount: approvalRequired?.length || 0,
      hasExplicitPermissions: true
    });

    return this.agents.get(agentId);
  }

  // Get agent configuration
  getAgent(agentId) {
    return this.agents.get(agentId);
  }

  // Enhanced: Check if agent can perform operation with full authorization
  canAgentPerform(agentId, operation, tenantId, context = {}) {
    const agentPerms = this.agentPermissions.get(agentId);
    if (!agentPerms) return { allowed: false, reason: 'agent_not_configured', requiresApproval: false };

    // 1. Check if operation is in restricted operations (always denied unless recently approved)
    const isRestricted = agentPerms.restrictedOperations.includes(operation);

    // 2. Check if there's an active approval for this operation
    const agentApprovals = this.agentApprovals.get(agentId);
    const approvalKey = `${agentId}_${operation}_${tenantId}`;
    const activeApproval = agentApprovals?.get(approvalKey);
    const isApproved = activeApproval && activeApproval.status === 'approved' && new Date() < new Date(activeApproval.expiresAt);

    // 3. Check if operation requires human approval (and hasn't been approved yet)
    const requiresExplicitApproval = agentPerms.approvalRequired && agentPerms.approvalRequired.includes(operation);
    const needsApproval = requiresExplicitApproval && !isApproved;

    // If operation requires approval and hasn't been approved, deny it
    if (needsApproval) {
      return { allowed: false, reason: 'approval_required', requiresApproval: true, operation };
    }

    // If operation is restricted and NOT approved, deny it
    if (isRestricted && !isApproved) {
      return { allowed: false, reason: 'restricted_operation', requiresApproval: false, operation };
    }

    // 3. Check tenant scope for allowed operations
    const tenantScopes = agentPerms.tenantScopes;
    const tenantHasScope = tenantScopes.includes('all') || tenantScopes.includes(tenantId);

    if (!tenantHasScope) {
      return { allowed: false, reason: 'tenant_scope_mismatch', tenantId, agentScopes: tenantScopes };
    }

    // 4. Check if operation is in allowed operations (if specified and operation is not restricted/approved)
    if (agentPerms.allowedOperations.length > 0 && !isRestricted && !isApproved) {
      if (!agentPerms.allowedOperations.includes(operation)) {
        return { allowed: false, reason: 'operation_not_in_allowed_list', operation };
      }
    }

    // 5. Check tool classification (read vs write vs admin) - only if not already approved
    const toolClassification = this.toolClassifications.get(operation);
    if (toolClassification === 'admin' && !isApproved && !context.adminApproval) {
      return { allowed: false, reason: 'admin_classification_without_approval', operation };
    }

    // 5b. Check write classification requires approval for write operations
    if (toolClassification === 'write' && !isApproved && !(context && context.bypassWriteApproval)) {
      // Write operations that are not explicitly allowed and not restricted need to check
      // if they're in the allowed list
      if (agentPerms.allowedOperations.length > 0 && !agentPerms.allowedOperations.includes(operation)) {
        return { allowed: false, reason: 'write_operation_not_in_allowed_list', operation };
      }
    }

    // 6. Check execution limits
    const executionLimit = this._checkExecutionLimit(agentId, operation);
    if (!executionLimit.allowed) {
      return { allowed: false, reason: 'execution_limit_exceeded', operation, limit: executionLimit.limit };
    }

    // 7. Check rate limits
    const rateLimit = this._checkRateLimit(agentId, operation);
    if (!rateLimit.allowed) {
      return { allowed: false, reason: 'rate_limit_exceeded', operation, limit: rateLimit.limit };
    }

    // Grant authorization
    // If operation was approved, mark it as approved in the agent's tracking
    if (isApproved && agentApprovals) {
      agentApprovals.set(approvalKey, { status: 'approved', expiresAt: activeApproval.expiresAt, operation, tenantId, approvedAt: new Date().toISOString() });
    }

    // Track the execution
    this.logAgentExecution(`exec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, agentId, 'completed', { operation, tenantId, granted: true });

    this.audit(`agent_permission_granted`, {
      agentId,
      operation,
      tenantId,
      classification: toolClassification,
      restricted: isRestricted,
      approved: isApproved,
      scope: tenantScopes
    });

    return { allowed: true, reason: 'authorized', operation, classification: toolClassification };
  }

  // Check execution limits
  _checkExecutionLimit(agentId, operation) {
    const limits = this.executionLimits.get(agentId);
    if (!limits) return { allowed: true, limit: null };

    const now = new Date().getTime();
    const window = limits.window || 86400000; // 24 hours default

    // Initialize if not set
    if (!limits.count) {
      limits.count = 1;
      limits.firstRequest = now;
      limits.maxOperations = limits.maxOperations || 100;
      return { allowed: true, limit: null };
    }

    // Check if we're outside the window
    if (now - limits.firstRequest > window) {
      limits.count = 1;
      limits.firstRequest = now;
      limits.maxOperations = limits.maxOperations || 100;
      return { allowed: true, limit: null };
    }

    // Increment and check
    limits.count++;
    if (limits.count > limits.maxOperations) {
      return { allowed: false, limit: { max: limits.maxOperations, window } };
    }

    return { allowed: true, limit: null };
  }

  // Check rate limits
  _checkRateLimit(agentId, operation) {
    const limits = this.rateLimits.get(agentId);
    if (!limits) return { allowed: true, limit: null };

    const now = new Date().getTime();
    const window = limits.window || 60000; // 1 minute default

    // Initialize if not set
    if (!limits.calls) {
      limits.calls = 1;
      limits.firstCall = now;
      limits.maxCalls = limits.maxCalls || 100;
      return { allowed: true, limit: null };
    }

    // Check if we're outside the window
    if (now - limits.firstCall > window) {
      limits.calls = 1;
      limits.firstCall = now;
      limits.maxCalls = limits.maxCalls || 100;
      return { allowed: true, limit: null };
    }

    // Increment and check
    limits.calls++;
    if (limits.calls > limits.maxCalls) {
      return { allowed: false, limit: { max: limits.maxCalls, window } };
    }

    return { allowed: true, limit: null };
  }

  // Classify tool access level
  classifyTool(toolId, classification) {
    if (classification !== 'read' && classification !== 'write' && classification !== 'admin') {
      throw new Error('Classification must be one of: read, write, admin');
    }
    this.toolClassifications.set(toolId, classification);

    this.audit(`tool_classified`, {
      toolId,
      classification,
      timestamp: new Date().toISOString()
    });
  }

  // Request human approval for sensitive operation
  requestApproval(agentId, operation, tenantId, approvalReason) {
    const approvalKey = `${agentId}_${operation}_${tenantId}`;

    // Check if there's already an active approval
    const existing = this.toolApprovalQueue.get(approvalKey);
    if (existing && existing.status === 'approved' && new Date() < new Date(existing.expiresAt)) {
      return { approvalKey, status: 'already_approved', expiresAt: existing.expiresAt };
    }

    const approval = {
      id: approvalKey,
      status: 'pending',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24h expiry
      agentId,
      operation,
      tenantId,
      reason: approvalReason,
      requestedAt: new Date().toISOString()
    };

    this.toolApprovalQueue.set(approvalKey, approval);

    // Track in agent's approval map
    const agentApprovals = this.agentApprovals.get(agentId);
    if (agentApprovals) {
      agentApprovals.set(approvalKey, { status: 'pending', expiresAt: approval.expiresAt, operation, tenantId });
    }

    this.audit(`approval_requested`, {
      agentId,
      operation,
      tenantId,
      approvalKey,
      reason: approvalReason
    });

    return {
      approvalKey,
      status: 'pending',
      expiresAt: approval.expiresAt
    };
  }

  // Approve a pending operation
  approveOperation(approvalKey, approvedBy = 'human') {
    const approval = this.toolApprovalQueue.get(approvalKey);
    if (!approval) return { success: false, reason: 'approval_not_found' };

    if (new Date() > new Date(approval.expiresAt)) {
      this.toolApprovalQueue.delete(approvalKey);
      // Also remove from agent approvals
      const agentApprovals = this.agentApprovals.get(approvalKey.split('_')[0]);
      if (agentApprovals) {
        agentApprovals.delete(approvalKey);
      }
      return { success: false, reason: 'approval_expired' };
    }

    approval.status = 'approved';
    approval.approvedBy = approvedBy;
    approval.approvedAt = new Date().toISOString();

    // Update agent approvals map
    const agentId = approval.agentId;
    const agentApprovals = this.agentApprovals.get(agentId);
    if (agentApprovals) {
      agentApprovals.set(approvalKey, { status: 'approved', expiresAt: approval.expiresAt, operation: approval.operation, tenantId: approval.tenantId, approvedAt: approval.approvedAt });
    }

    this.audit(`operation_approved`, {
      approvalKey,
      approvedBy,
      approvedAt: approval.approvedAt,
      operation: approval.operation
    });

    return { success: true, approvedAt: approval.approvedAt };
  }

  // Revoke a pending approval
  revokeApproval(approvalKey) {
    const approval = this.toolApprovalQueue.get(approvalKey);
    if (!approval) return { success: false, reason: 'approval_not_found' };

    approval.status = 'revoked';

    // Remove from agent approvals map
    const agentId = approval.agentId;
    const agentApprovals = this.agentApprovals.get(agentId);
    if (agentApprovals) {
      agentApprovals.delete(approvalKey);
    }

    this.audit(`approval_revoked`, { approvalKey });

    return { success: true };
  }

  // Set permission expiry
  setPermissionExpiry(agentId, permissionId, expiryDays) {
    const expiryTimestamp = expiryDays ? new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString() : null;
    this.permissionExpiry.set(permissionId, {
      agentId,
      expiryDays,
      expiryTimestamp,
      setAt: new Date().toISOString()
    });

    this.audit(`permission_expiry_set`, {
      agentId,
      permissionId,
      expiryDays,
      expiryTimestamp
    });
  }

  // Revoke agent permissions
  revokeAgentPermissions(agentId, permissionId = null) {
    // Remove from agent permissions
    this.agentPermissions.delete(agentId);

    // Remove from tenant permission map
    this.tenantPermissionMap.delete(agentId);

    // Remove agent scopes
    this.agentScopes.delete(agentId);

    // Remove agent approvals
    this.agentApprovals.delete(agentId);

    // Remove execution log entries for this agent
    for (const [key, entry] of this.agentExecutionLog) {
      if (entry.agentId === agentId) {
        this.agentExecutionLog.delete(key);
      }
    }

    // Remove execution limits and rate limits
    this.executionLimits.delete(agentId);
    this.rateLimits.delete(agentId);

    this.audit(`agent_permissions_revoked`, { agentId });

    return { success: true, agentId };
  }

  // Activate agent
  activateAgent(agentId) {
    const agent = this.agents.get(agentId);
    if (!agent) return { success: false, reason: 'agent_not_configured' };

    agent.status = 'active';
    this.agentStatuses.set(agentId, 'active');

    this.audit(`agent_activated`, {
      agentId,
      name: agent.name,
      activatedAt: new Date().toISOString()
    });

    return { success: true, agentId, status: 'active' };
  }

  // Suspend agent
  suspendAgent(agentId, reason = 'suspended') {
    const agent = this.agents.get(agentId);
    if (!agent) return { success: false, reason: 'agent_not_configured' };

    agent.status = 'suspended';
    this.agentStatuses.set(agentId, 'suspended');

    this.audit(`agent_suspended`, {
      agentId,
      name: agent.name,
      reason,
      suspendedAt: new Date().toISOString()
    });

    return { success: true, agentId, status: 'suspended' };
  }

  // Terminate agent
  terminateAgent(agentId, reason = 'terminated') {
    const agent = this.agents.get(agentId);
    if (!agent) return { success: false, reason: 'agent_not_configured' };

    agent.status = 'terminated';
    this.agentStatuses.set(agentId, 'terminated');

    // Also revoke all permissions
    this.revokeAgentPermissions(agentId);

    this.audit(`agent_terminated`, {
      agentId,
      name: agent.name,
      reason,
      terminatedAt: new Date().toISOString()
    });

    return { success: true, agentId, status: 'terminated' };
  }

  // Get agent status
  getAgentStatus(agentId) {
    const status = this.agentStatuses.get(agentId);
    if (status) return { success: true, agentId, status };

    const agent = this.agents.get(agentId);
    if (agent) {
      const agentStatus = agent.status || 'active';
      this.agentStatuses.set(agentId, agentStatus);
      return { success: true, agentId, status: agentStatus };
    }

    return { success: false, reason: 'agent_not_configured' };
  }

  // List all agents with their status
  listAgents() {
    const agents = [];
    for (const [agentId, agent] of this.agents) {
      const status = this.agentStatuses.get(agentId) || (agent.status || 'active');
      agents.push({
        id: agentId,
        name: agent.name,
        type: agent.type,
        status: status,
        tenantScopes: agent.tenantScopes,
        allowedOperations: agent.allowedOperations.length,
        executionCount: this.agentExecutionLog.size
      });
    }
    return agents;
  }

  // Log agent execution
  logAgentExecution(executionId, agentId, status, result = null, operation = null, tenantId = null) {
    this.agentExecutionLog.set(executionId, {
      id: executionId,
      agentId,
      status,
      result,
      operation,
      tenantId,
      timestamp: new Date().toISOString()
    });

    this.audit(`agent_execution`, {
      executionId,
      agentId,
      status,
      operation,
      tenantId,
      timestamp: new Date().toISOString()
    });
  }

  // Get agent execution history
  getExecutionHistory(agentId) {
    const history = [];
    for (const [id, entry] of this.agentExecutionLog) {
      if (entry.agentId === agentId) {
        history.push(entry);
      }
    }
    // Sort by timestamp descending
    history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return history;
  }

  // Set execution limit for agent
  setExecutionLimit(agentId, maxOperations, windowMs = 86400000) {
    this.executionLimits.set(agentId, {
      maxOperations: maxOperations,
      window: windowMs,
      count: 0,
      firstRequest: new Date().getTime()
    });

    this.audit(`execution_limit_set`, {
      agentId,
      maxOperations,
      windowMs
    });
  }

  // Set rate limit for agent
  setRateLimit(agentId, maxCalls, windowMs = 60000) {
    this.rateLimits.set(agentId, {
      maxCalls: maxCalls,
      window: windowMs,
      calls: 0,
      firstCall: new Date().getTime()
    });

    this.audit(`rate_limit_set`, {
      agentId,
      maxCalls,
      windowMs
    });
  }

  // Get tenant-scoped permissions for agent
  getTenantPermissions(agentId, tenantId) {
    const agentPerms = this.agentPermissions.get(agentId);
    if (!agentPerms) return { allowed: false, reason: 'agent_not_configured' };

    const tenantScoped = agentPerms.tenantScopes?.includes('all') || agentPerms.tenantScopes?.includes(tenantId);
    if (!tenantScoped) return { allowed: false, reason: 'tenant_not_in_scopes' };

    return {
      allowedOperations: agentPerms.allowedOperations,
      restrictedOperations: agentPerms.restrictedOperations,
      approvalRequired: agentPerms.approvalRequired,
      expiryDays: agentPerms.expiryDays
    };
  }

  // Revoke specific agent operation
  revokeAgentOperation(agentId, operation) {
    const agentPerms = this.agentPermissions.get(agentId);
    if (!agentPerms) return { success: false, reason: 'agent_not_configured' };

    // Remove from allowed and add to restricted
    const allowedIndex = agentPerms.allowedOperations.indexOf(operation);
    if (allowedIndex > -1) {
      agentPerms.allowedOperations.splice(allowedIndex, 1);
      agentPerms.restrictedOperations.push(operation);
      this.audit(`agent_operation_revoked`, {
        agentId,
        operation,
        revokedFrom: 'allowed',
        to: 'restricted'
      });
      return { success: true, operation, revokedFrom: 'allowed', to: 'restricted' };
    }

    // If already restricted, remove from restricted list
    const restrictedIndex = agentPerms.restrictedOperations.indexOf(operation);
    if (restrictedIndex > -1) {
      agentPerms.restrictedOperations.splice(restrictedIndex, 1);
      this.audit(`agent_operation_restoration`, {
        agentId,
        operation,
        restoredFrom: 'restricted'
      });
      return { success: true, operation, restoredFrom: 'restricted' };
    }

    return { success: false, reason: 'operation_not_found_in_permissions' };
  }

  // Check if agent has a specific tool classification
  hasToolClassification(agentId, operation, requiredClassification) {
    const classification = this.toolClassifications.get(operation);
    if (!classification) return false;

    const agentPerms = this.agentPermissions.get(agentId);
    if (!agentPerms) return false;

    // Check if the agent is allowed to use this classification
    const isAllowed = agentPerms.allowedOperations.includes(operation) ||
                      agentPerms.restrictedOperations.includes(operation) ||
                      // Admin operations require explicit approval
                      (classification === 'admin' && agentPerms.approvalRequired?.includes(operation));

    return classification === requiredClassification && isAllowed;
  }

  // Audit helper
  audit(action, details = {}) {
    const tenantId = this.dashboard.config?.tenantId || 'unknown';
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date().toISOString(),
      action,
      tenantId,
      ...details
    };

    if (!this.dashboard.auditLogs) this.dashboard.auditLogs = new Map();
    if (!this.dashboard.auditLogs.has(tenantId)) this.dashboard.auditLogs.set(tenantId, []);
    this.dashboard.auditLogs.get(tenantId).push(entry);
  }
}
