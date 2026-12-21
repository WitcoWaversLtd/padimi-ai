// Multi-Agent Coordination for Padi Mi
// Specialised agent collaboration, controlled task delegation, and privilege escalation prevention

export class AIMultiAgentCoordination {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.agentCapabilities = new Map(); // agentId -> capability map
    this.taskQueues = new Map(); // queueId -> task queue
    this.agentTaskAssignments = new Map(); // agentId -> Set of taskIds
    this.collaborationPartners = new Map(); // agentId -> Set of compatible agentIds
    this.executionHistory = new Map(); // executionId -> history record
    this.privilegeEscalationLog = new Map(); // escalationId -> log entry
  }

  // Profile an agent's capabilities based on its configuration
  profileAgentCapabilities(agentId, agentConfig) {
    const capabilities = new Map();

    // Extract capabilities from agent type and allowed operations
    const typeCapabilities = this._getTypeCapabilities(agentConfig.type || 'general');
    typeCapabilities.forEach(cap => capabilities.set(cap, true));

    // Extract from allowed operations
    (agentConfig.allowedOperations || []).forEach(op => {
      const baseCap = this._operationToCapability(op);
      if (baseCap) capabilities.set(baseCap, true);
    });

    // Extract from restricted operations (inverted - what they CANNOT do)
    (agentConfig.restrictedOperations || []).forEach(op => {
      const cap = this._operationToCapability(op);
      if (cap) capabilities.delete(cap);
    });

    this.agentCapabilities.set(agentId, capabilities);

    // Update collaboration partners based on capabilities
    this._updateCollaborationPartners(agentId, capabilities);

    return capabilities;
  }

  _getTypeCapabilities(agentType) {
    const typeMap = {
      'sales': ['lead_generation', 'customer_outreach', 'deal_closure'],
      'customer_service': ['inquiry_handling', 'issue_resolution', 'customer_retention'],
      'finance': ['financial_analysis', 'budget_management', 'reporting'],
      'bi': ['executive_summary', 'metric_tracking', 'trend_analysis'],
      'marketing': ['campaign_management', 'lead_generation', 'content_creation'],
      'hr': ['employee_onboarding', 'policy_enforcement', 'compliance'],
      'project_management': ['task_tracking', 'milestone_monitoring', 'resource_allocation'],
      'data_analysis': ['data_queries', 'trend_analysis', 'pattern_detection'],
      'it_support': ['incident_management', 'system_monitoring', 'troubleshooting'],
      'general': ['general_tasks', 'information_retrieval', 'basic_automation']
    };

    return typeMap[agentType] || typeMap['general'];
  }

  _operationToCapability(operation) {
    const map = {
      'read:customer_data': 'customer_profiling',
      'create:lead': 'lead_generation',
      'update:lead': 'lead_management',
      'create:ticket': 'issue_handling',
      'update:ticket': 'ticket_management',
      'read:financial_data': 'financial_analysis',
      'create:financial_report': 'reporting',
      'read:executive_dashboard': 'executive_summary',
      'create:task': 'task_tracking',
      'update:task': 'task_management',
      'restart:service': 'system_monitoring'
    };

    return map[operation] || null;
  }

  _updateCollaborationPartners(agentId, capabilities) {
    // Update collaboration partners based on agent capabilities
    if (!this.collaborationPartners.has(agentId)) {
      this.collaborationPartners.set(agentId, new Set());
    }
  }

  // Controlled task delegation from one agent to another
  delegateTask(fromAgentId, toAgentId, taskId, taskDetails, context = {}) {
    // Check if from agent has delegation capability
    const fromCaps = this.agentCapabilities.get(fromAgentId);
    if (!fromCaps || !fromCaps.has('task_delegation')) {
      return { success: false, reason: 'from_agent_no_delegation_capability' };
    }

    // Check if to agent exists and is compatible
    const toCaps = this.agentCapabilities.get(toAgentId);
    if (!toCaps) {
      return { success: false, reason: 'to_agent_not_profiled' };
    }

    // Check capability compatibility - to agent must have relevant capabilities
    const requiredCaps = this._getTaskCapabilities(taskDetails);
    const hasRequiredCaps = [...requiredCaps].every(cap => toCaps.has(cap));
    if (!hasRequiredCaps) {
      return { success: false, reason: 'to_agent_missing_required_capabilities', required: [...requiredCaps], available: [...toCaps.keys()] };
    }

    // Check tenant scope compatibility
    const fromAgent = this.dashboard.agents?.get(fromAgentId);
    const toAgent = this.dashboard.agents?.get(toAgentId);

    if (fromAgent && toAgent) {
      const fromScopes = fromAgent.tenantScopes || [];
      const toScopes = toAgent.tenantScopes || [];

      const fromHasAllScope = fromScopes.includes('all');
      const toHasAllScope = toScopes.includes('all');
      const sharedScope = fromScopes.some(s => toScopes.includes(s));

      if (!fromHasAllScope && !toHasAllScope && !sharedScope) {
        return { success: false, reason: 'tenant_scope_mismatch', fromScopes, toScopes };
      }
    }

    // Create the task delegation record
    const delegation = {
      id: `delegation-${Date.now()}-${taskId}`,
      fromAgentId,
      toAgentId,
      taskId,
      taskDetails,
      status: 'pending',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      delegationType: 'controlled'
    };

    // Store in task queues
    if (!this.taskQueues.has(toAgentId)) {
      this.taskQueues.set(toAgentId, new Map());
    }
    this.taskQueues.get(toAgentId).set(taskId, delegation);

    // Track agent task assignments
    if (!this.agentTaskAssignments.has(fromAgentId)) {
      this.agentTaskAssignments.set(fromAgentId, new Set());
    }
    this.agentTaskAssignments.get(fromAgentId).add(taskId);

    if (!this.agentTaskAssignments.has(toAgentId)) {
      this.agentTaskAssignments.set(toAgentId, new Set());
    }
    this.agentTaskAssignments.get(toAgentId).add(taskId);

    // Audit the delegation
    this.audit(`task_delegated`, {
      delegationId: delegation.id,
      fromAgentId,
      toAgentId,
      taskId,
      taskType: taskDetails?.type || 'unknown',
      expiry: delegation.expiresAt
    });

    return {
      success: true,
      delegationId: delegation.id,
      taskId,
      status: 'pending',
      expiresAt: delegation.expiresAt
    };
  }

  _getTaskCapabilities(taskDetails) {
    const capabilities = new Set();
    const type = taskDetails?.type || '';

    const typeMap = {
      'read': ['information_retrieval', 'data_query'],
      'write': ['data_modification', 'create_record'],
      'admin': ['system_configuration', 'privilege_escalation'],
      'analysis': ['data_analysis', 'pattern_detection'],
      'delegate': ['task_delegation', 'collaboration'],
      'summary': ['executive_summary', 'metric_synthesis']
    };

    const typeCaps = typeMap[type] || [];
    typeCaps.forEach(cap => capabilities.add(cap));

    // Also check for operation-based capabilities
    const operation = taskDetails?.operation || '';
    if (operation) {
      const cap = this._operationToCapability(operation);
      if (cap) capabilities.add(cap);
    }

    return capabilities;
  }

  // Register collaboration partnership between two agents
  registerCollaboration(agentId1, agentId2, collaborationType = 'cooperative') {
    // Check both agents exist
    const agent1 = this.dashboard.agents?.get(agentId1);
    const agent2 = this.dashboard.agents?.get(agentId2);

    if (!agent1 || !agent2) {
      throw new Error('One or both agents not found');
    }

    // Check tenant scope compatibility
    const scopes1 = agent1.tenantScopes || [];
    const scopes2 = agent2.tenantScopes || [];

    const fromAll = scopes1.includes('all');
    const toAll = scopes2.includes('all');
    const sharedScope = scopes1.some(s => scopes2.includes(s));

    if (!fromAll && !toAll && !sharedScope) {
      return { success: false, reason: 'tenant_scope_mismatch_for_collaboration' };
    }

    // Register the partnership
    if (!this.collaborationPartners.has(agentId1)) {
      this.collaborationPartners.set(agentId1, new Set());
    }
    this.collaborationPartners.get(agentId1).add(agentId2);

    if (!this.collaborationPartners.has(agentId2)) {
      this.collaborationPartners.set(agentId2, new Set());
    }
    this.collaborationPartners.get(agentId2).add(agentId1);

    // Store collaboration metadata
    const collaborationInfo = {
      agentId1,
      agentId2,
      collaborationType,
      establishedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'active'
    };

    this.audit(`collaboration_registered`, collaborationInfo);

    return {
      success: true,
      collaborationKey1: `${agentId1}_${agentId2}`,
      collaborationKey2: `${agentId2}_${agentId1}`,
      collaborationInfo
    };
  }

  // Check if two agents can collaborate
  canCollaborate(agentId1, agentId2) {
    const partners1 = this.collaborationPartners.get(agentId1);
    const partners2 = this.collaborationPartners.get(agentId2);

    if (!partners1 || !partners2) return { canCollaborate: false };

    return {
      canCollaborate: partners1.has(agentId2) || partners2.has(agentId1),
      partner: partners1.has(agentId2) ? agentId2 : partner1
    };
  }

  // Add a task to an agent's queue
  addToTaskQueue(agentId, taskId, task) {
    if (!this.taskQueues.has(agentId)) {
      this.taskQueues.set(agentId, new Map());
    }
    this.taskQueues.get(agentId).set(taskId, {
      ...task,
      status: 'pending',
      createdAt: new Date().toISOString(),
      agentId,
      taskId
    });

    // Track assignment
    if (!this.agentTaskAssignments.has(agentId)) {
      this.agentTaskAssignments.set(agentId, new Set());
    }
    this.agentTaskAssignments.get(agentId).add(taskId);

    this.audit(`task_queued`, {
      agentId,
      taskId,
      taskType: task.type || 'unknown'
    });

    return { success: true, taskId, status: 'pending' };
  }

  // Mark a task as completed with result
  completeTask(agentId, taskId, result) {
    const queue = this.taskQueues.get(agentId);
    if (!queue) return { success: false, reason: 'agent_has_no_task_queue' };

    const task = queue.get(taskId);
    if (!task) return { success: false, reason: 'task_not_found_in_queue' };

    // Update task status
    task.status = 'completed';
    task.completedAt = new Date().toISOString();
    task.result = result;

    // Update execution history
    const historyId = `history-${Date.now()}-${taskId}`;
    this.executionHistory.set(historyId, {
      id: historyId,
      agentId,
      taskId,
      status: 'completed',
      result,
      completedAt: new Date().toISOString()
    });

    // Remove from active queue
    queue.delete(taskId);

    // Update agent task assignments
    const assignments = this.agentTaskAssignments.get(agentId);
    if (assignments) {
      assignments.delete(taskId);
    }

    this.audit(`task_completed`, {
      agentId,
      taskId,
      resultSuccess: result ? true : false,
      completionTime: new Date().toISOString()
    });

    return { success: true, taskId, status: 'completed' };
  }

  // Mark a task as failed with error information
  failTask(agentId, taskId, error, options = {}) {
    const queue = this.taskQueues.get(agentId);
    if (!queue) return { success: false, reason: 'agent_has_no_task_queue' };

    const task = queue.get(taskId);
    if (!task) return { success: false, reason: 'task_not_found_in_queue' };

    // Update task status
    task.status = 'failed';
    task.failedAt = new Date().toISOString();
    task.error = error.message || String(error);
    task.errorType = error.constructor ? error.constructor.name : 'Error';

    // Attempt failure recovery
    if (options.retry) {
      this._attemptRecovery(agentId, taskId, task, 'retry', options);
    }

    if (options.escalate) {
      this._attemptRecovery(agentId, taskId, task, 'escalate', options);
    }

    // Update execution history
    const historyId = `history-${Date.now()}-${taskId}`;
    this.executionHistory.set(historyId, {
      id: historyId,
      agentId,
      taskId,
      status: 'failed',
      error: task.error,
      failedAt: task.failedAt
    });

    // Remove from active queue
    queue.delete(taskId);

    // Update agent task assignments
    const assignments = this.agentTaskAssignments.get(agentId);
    if (assignments) {
      assignments.delete(taskId);
    }

    this.audit(`task_failed`, {
      agentId,
      taskId,
      error: task.error,
      escalated: options.escalate || false
    });

    return { success: true, taskId, status: 'failed', error: task.error };
  }

  _attemptRecovery(agentId, taskId, task, type, options) {
    const recoveryId = `recovery-${Date.now()}-${taskId}`;

    this.privilegeEscalationLog.set(recoveryId, {
      id: recoveryId,
      agentId,
      taskId,
      type,
      attemptedAt: new Date().toISOString(),
      ...options
    });

    this.audit(`privilege_escalation_attempt`, {
      recoveryId,
      agentId,
      taskId,
      type,
      ...options
    });

    return { recoveryId, type, logged: true };
  }

  // Check if a privilege escalation is authorized
  checkPrivilegeEscalation(agentId, targetOperation, currentPermissionLevel, context = {}) {
    const agentApprovals = this.dashboard.agentArchitecture?.agentApprovals?.get(agentId);
    if (!agentApprovals) return { authorized: false, reason: 'no_approval_tracking' };

    const approvalKey = `escalation_${targetOperation}_${agentId}`;
    const activeApproval = agentApprovals.get(approvalKey);

    if (!activeApproval) return { authorized: false, reason: 'no_escalation_approval' };

    const isValid = activeApproval.status === 'approved' && new Date() < new Date(activeApproval.expiresAt);
    if (!isValid) {
      agentApprovals.delete(approvalKey);
      return { authorized: false, reason: 'escalation_approval_expired' };
    }

    if (activeApproval.operation !== targetOperation) {
      return { authorized: false, reason: 'escalation_operation_mismatch' };
    }

    return {
      authorized: true,
      approvedAt: activeApproval.approvedAt,
      expiresAt: activeApproval.expiresAt
    };
  }

  // Get execution history
  getExecutionHistory(agentId = null) {
    const history = [];
    for (const [id, entry] of this.executionHistory) {
      if (!agentId || entry.agentId === agentId) {
        history.push(entry);
      }
    }
    history.sort((a, b) => new Date(b.completedAt || b.failedAt) - new Date(a.completedAt || a.failedAt));
    return history;
  }

  // Get task queue for an agent
  getTaskQueue(agentId) {
    return this.taskQueues.get(agentId) || new Map();
  }

  // Get collaboration partners for an agent
  getCollaborationPartners(agentId) {
    return this.collaborationPartners.get(agentId) || new Set();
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
