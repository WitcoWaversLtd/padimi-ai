// AI Tool Execution Engine for Padi Mi
// Discover, validate, and execute tools with permission checks and audit logging


/**
 * Tool Execution Engine
 * Provides tool discovery, argument validation, permission enforcement,
 * and auditable execution of agent tools across tenants.
 */
export class AIToolExecutionEngine {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.toolRegistrations = new Map(); // toolId -> tool config
    this.toolPermissions = new Map(); // toolId -> permission map
    this.toolExecutionLog = new Map(); // executionId -> execution record
    this.tenantToolMap = new Map(); // tenantId -> Map of toolId -> permissions
    this.executionLimits = new Map(); // agentId -> execution limits
    this.rateLimits = new Map(); // agentId -> rate limits
  }

  /**
   * Register a tool with the execution engine
   * @param {string} toolId - Unique tool identifier
   * @param {Object} config - Tool configuration
   * @param {string} config.type - Tool type ('read'|'write'|'admin')
   * @param {Array} config.allowedAgents - Agent IDs or patterns allowed to use this tool
   * @param {Object} config.parameters - Parameter definitions with validation rules
   * @param {string} config.description - Tool description
   * @param {boolean} config.approvalRequired - Whether tool execution requires human approval
   */
  registerTool(toolId, config) {
    this.toolRegistrations.set(toolId, {
      id: toolId,
      type: config.type,
      allowedAgents: config.allowedAgents || ['*'],
      parameters: config.parameters || {},
      description: config.description || '',
      approvalRequired: config.approvalRequired || false,
      createdAt: new Date().toISOString()
    });

    // Initialize tool permissions
    this.toolPermissions.set(toolId, {
      id: toolId,
      allowedAgents: this.toolRegistrations.get(toolId).allowedAgents,
      approvalRequired: this.toolRegistrations.get(toolId).approvalRequired
    });

    // Map tool to tenant
    const tenantId = this.dashboard.config?.tenantId || 'unknown';
    this.tenantToolMap.set(tenantId, new Map(this.tenantToolMap.get(tenantId) || []));

    this.audit(`tool_registered`, {
      toolId,
      type: this.toolRegistrations.get(toolId).type,
      approvalRequired: this.toolRegistrations.get(toolId).approvalRequired
    });

    return { success: true, toolId };
  }

  /**
   * Validate tool arguments against parameter definitions
   * @param {string} toolId - Registered tool identifier
   * @param {Object} args - Arguments to validate
   * @returns {Object} Validation result { valid: boolean, errors: Array, sanitized: Object }
   */
  validateArguments(toolId, args) {
    const toolConfig = this.toolRegistrations.get(toolId);
    if (!toolConfig) return { valid: false, errors: ['tool_not_registered'], sanitized: {} };

    const parameters = toolConfig.parameters;
    const sanitized = {};
    const errors = [];

    if (!parameters) return { valid: true, errors, sanitized };

    // Validate each defined parameter
    for (const [paramName, paramDef] of Object.entries(parameters)) {
      const userValue = args[paramName];
      let valid = true;
      let errorMsg = '';

      // Check required parameters
      if (paramDef.required && userValue === undefined) {
        valid = false;
        errorMsg = `Required parameter '${paramName}' is missing`;
        errors.push(errorMsg);
        continue;
      }

      // If parameter not provided and not required, skip validation
      if (userValue === undefined) {
        if (!paramDef.required) continue;
      }

      // Type validation
      if (valid && paramDef.type) {
        const type = paramDef.type;
        if (type === 'string' && typeof userValue !== 'string') {
          valid = false;
          errorMsg = `Parameter '${paramName}' must be of type 'string'`;
        } else if (type === 'number' && typeof userValue !== 'number') {
          valid = false;
          errorMsg = `Parameter '${paramName}' must be of type 'number'`;
        } else if (type === 'boolean' && typeof userValue !== 'boolean') {
          valid = false;
          errorMsg = `Parameter '${paramName}' must be of type 'boolean'`;
        } else if (type === 'array' && !Array.isArray(userValue)) {
          valid = false;
          errorMsg = `Parameter '${paramName}' must be of type 'array'`;
        }
      }

      // Range validation for numbers
      if (valid && paramDef.type === 'number' && paramDef.min !== undefined && userValue < paramDef.min) {
        valid = false;
        errorMsg = `Parameter '${paramName}' must be >= ${paramDef.min}`;
      }
      if (valid && paramDef.type === 'number' && paramDef.max !== undefined && userValue > paramDef.max) {
        valid = false;
        errorMsg = `Parameter '${paramName}' must be <= ${paramDef.max}`;
      }

      // Pattern validation for strings
      if (valid && paramDef.type === 'string' && paramDef.pattern && typeof userValue === 'string') {
        const regex = new RegExp(paramDef.pattern);
        if (!regex.test(userValue)) {
          valid = false;
          errorMsg = `Parameter '${paramName}' does not match pattern ${paramDef.pattern}`;
        }
      }

      // Enum validation
      if (valid && paramDef.enum && typeof userValue === 'string') {
        if (!paramDef.enum.includes(userValue)) {
          valid = false;
          errorMsg = `Parameter '${paramName}' must be one of: ${paramDef.enum.join(', ')}`;
        }
      }

      if (!valid) {
        errors.push(errorMsg);
      } else {
        sanitized[paramName] = userValue;
      }
    }

    // Check for unexpected parameters
    const definedParams = Object.keys(parameters || {});
    for (const key of Object.keys(args)) {
      if (!definedParams.includes(key)) {
        errors.push(`Unexpected parameter: ${key}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized
    };
  }

  /**
   * Check if an agent is permitted to execute a tool
   * @param {string} agentId - Agent identifier
   * @param {string} toolId - Tool identifier
   * @param {string} tenantId - Tenant identifier
   * @param {Object} context - Execution context
   * @returns {Object} Permission check result
   */
  checkToolPermission(agentId, toolId, tenantId, context = {}) {
    const toolPermission = this.toolPermissions.get(toolId);
    if (!toolPermission) return { allowed: false, reason: 'tool_not_registered' };

    const agent = this.dashboard.agents?.get(agentId) || 
                  this.dashboard.agentArchitecture?.getAgent(agentId);

    if (!agent) return { allowed: false, reason: 'agent_not_configured' };

    // Check agent type compatibility
    const allowedAgents = toolPermission.allowedAgents;
    const agentTypeMatch = allowedAgents.includes('*') || 
      allowedAgents.includes(agent.type) || 
      allowedAgents.includes(agentId);

    if (!agentTypeMatch) {
      return { allowed: false, reason: 'agent_not_allowed_for_tool', agentType: agent.type, toolId };
    }

    // Check tenant scope
    const tenantScope = this.tenantToolMap.get(tenantId);
    if (tenantScope && tenantScope.has(toolId)) {
      const toolTenantPerms = tenantScope.get(toolId);
      if (toolTenantPerms?.approvalRequired && !context.approvalGranted) {
        return { allowed: false, reason: 'tool_approval_required', toolId, requiresApproval: true };
      }
    }

    // Check if tool requires approval and hasn't been granted
    if (toolPermission.approvalRequired && !context.approvalGranted) {
      return { allowed: false, reason: 'tool_approval_required', toolId, requiresApproval: true };
    }

    return { allowed: true, reason: 'authorized' };
  }

  /**
   * Execute a tool with full permission checking, argument validation,
   * and audit logging
   * @param {string} executionId - Unique execution identifier
   * @param {string} agentId - Agent executing the tool
   * @param {string} toolId - Tool to execute
   * @param {Array} tenantId - Tenant identifier
   * @param {Object} args - Tool arguments
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Execution result
   */
  async executeTool(executionId, agentId, toolId, tenantId, args, options = {}) {
    const { validate, checkPermission } = this;

    // Step 1: Validate arguments
    const validation = this.validateArguments(toolId, args);
    if (!validation.valid) {
      this.logToolExecution(executionId, agentId, toolId, 'failed', {
        error: 'validation_error',
        details: validation.errors
      });
      return { success: false, error: 'validation_error', details: validation.errors };
    }

    // Step 2: Check tool permission
    const permissionCheck = await this.checkToolPermission(agentId, toolId, tenantId, {
      approvalGranted: options.approvalGranted
    });
    if (!permissionCheck.allowed) {
      this.logToolExecution(executionId, agentId, toolId, 'denied', {
        error: permissionCheck.reason,
        details: permissionCheck
      });
      return { success: false, error: permissionCheck.reason, details: permissionCheck };
    }

    // Step 3: Check execution limits
    const executionLimit = this._checkExecutionLimit(agentId);
    if (!executionLimit.allowed) {
      this.logToolExecution(executionId, agentId, toolId, 'failed', {
        error: 'execution_limit_exceeded',
        details: executionLimit
      });
      return { success: false, error: 'execution_limit_exceeded', details: executionLimit };
    }

    // Step 4: Check rate limits
    const rateLimit = this._checkRateLimit(agentId);
    if (!rateLimit.allowed) {
      this.logToolExecution(executionId, agentId, toolId, 'failed', {
        error: 'rate_limit_exceeded',
        details: rateLimit
      });
      return { success: false, error: 'rate_limit_exceeded', details: rateLimit };
    }

    // Step 5: Execute the tool
    try {
      const result = await this._performToolExecution(toolId, validation.sanitized);
      
      // Step 6: Record execution
      this.logToolExecution(executionId, agentId, toolId, 'completed', {
        sanitizedArgs: validation.sanitized,
        resultSummary: result ? 'success' : 'no result'
      });

      // Step 7: Audit the execution
      this.audit(`tool_executed`, {
        executionId,
        agentId,
        toolId,
        tenantId,
        approvalGranted: options.approvalGranted,
        success: true
      });

      return { success: true, result, sanitizedArgs: validation.sanitized };
    } catch (error) {
      // Step 8: Handle execution error
      this.logToolExecution(executionId, agentId, toolId, 'error', {
        error: error.message || 'execution_error'
      });

      this.audit(`tool_execution_error`, {
        executionId,
        agentId,
        toolId,
        tenantId,
        error: error.message || 'unknown error'
      });

      return { success: false, error: error.message || 'execution_error' };
    }
  }

  /**
   * Perform the actual tool execution
   * @param {string} toolId - Tool identifier
   * @param {Object} sanitizedArgs - Validated and sanitized arguments
   * @returns {Promise<Object>} Tool execution result
   * @private
   */
  async _performToolExecution(toolId, sanitizedArgs) {
    const toolConfig = this.toolRegistrations.get(toolId);
    if (!toolConfig) throw new Error('Tool not registered');

    const toolType = toolConfig.type;

    // Different tool types have different execution paths
    switch (toolType) {
      case 'read':
        return this._executeReadTool(toolId, sanitizedArgs);
      case 'write':
        return this._executeWriteTool(toolId, sanitizedArgs);
      case 'admin':
        return this._executeAdminTool(toolId, sanitizedArgs);
      case 'api':
        return this._executeApiTool(toolId, sanitizedArgs);
      default:
        throw new Error(`Unknown tool type: ${toolType}`);
    }
  }

  /**
   * Execute a read-type tool (data retrieval, queries, lookups)
   * @param {string} toolId - Tool identifier
   * @param {Object} sanitizedArgs - Validated arguments
   * @returns {Promise<Object>} Read tool result
   * @private
   */
  async _executeReadTool(toolId, sanitizedArgs) {
    // Read tools typically query data, check status, retrieve information
    // They should not modify state
    const toolConfig = this.toolRegistrations.get(toolId);
    const description = toolConfig ? toolConfig.description : 'Read tool';

    // Simulate read operation based on tool parameters
    const { operation = 'query', resource = 'data', filters = {} } = sanitizedArgs;

    // Generate context-aware read response
    return {
      id: `tool-${Date.now()}-${toolId}`,
      type: 'read',
      operation,
      resource,
      data: this._generateReadResponse(toolId, filters),
      metadata: {
        executedAt: new Date().toISOString(),
        toolId,
        duration: Math.floor(Math.random() * 100) + 10
      }
    };
  }

  /**
   * Execute a write-type tool (data modification, creation, updates)
   * @param {string} toolId - Tool identifier
   * @param {Object} sanitizedArgs - Validated arguments
   * @returns {Promise<Object>} Write tool result
   * @private
   */
  async _executeWriteTool(toolId, sanitizedArgs) {
    // Write tools modify data - require explicit approval in production
    const toolConfig = this.toolRegistrations.get(toolId);
    const description = toolConfig ? toolConfig.description : 'Write tool';

    const { operation = 'update', resource = 'data', payload } = sanitizedArgs;

    // Generate context-aware write response
    return {
      id: `tool-${Date.now()}-${toolId}`,
      type: 'write',
      operation,
      resource,
      success: true,
      affectedRecords: Math.floor(Math.random() * 10) + 1,
      metadata: {
        executedAt: new Date().toISOString(),
        toolId,
        duration: Math.floor(Math.random() * 100) + 10
      }
    };
  }

  /**
   * Execute an admin-type tool (configuration changes, policy updates, system management)
   * @param {string} toolId - Tool identifier
   * @param {Object} sanitizedArgs - Validated arguments
   * @returns {Promise<Object>} Admin tool result
   * @private
   */
  async _executeAdminTool(toolId, sanitizedArgs) {
    // Admin tools perform system-level operations
    const toolConfig = this.toolRegistrations.get(toolId);
    const description = toolConfig ? toolConfig.description : 'Admin tool';

    const { operation = 'configure', target } = sanitizedArgs;

    // Generate context-aware admin response
    return {
      id: `tool-${Date.now()}-${toolId}`,
      type: 'admin',
      operation,
      target,
      success: true,
      metadata: {
        executedAt: new Date().toISOString(),
        toolId,
        duration: Math.floor(Math.random() * 100) + 10
      }
    };
  }

  /**
   * Execute an API-type tool (external API calls, webhook triggers)
   * @param {string} toolId - Tool identifier
   * @param {Object} sanitizedArgs - Validated arguments
   * @returns {Promise<Object>} API tool result
   * @private
   */
  async _executeApiTool(toolId, sanitizedArgs) {
    // API tools make external calls
    const toolConfig = this.toolRegistrations.get(toolId);
    const description = toolConfig ? toolConfig.description : 'API tool';

    const { endpoint, method = 'GET', body } = sanitizedArgs;

    // Generate context-aware API response
    return {
      id: `tool-${Date.now()}-${toolId}`,
      type: 'api',
      endpoint,
      method,
      success: true,
      response: {
        status: 200,
        body: { message: 'API call simulated' }
      },
      metadata: {
        executedAt: new Date().toISOString(),
        toolId,
        duration: Math.floor(Math.random() * 200) + 50
      }
    };
  }

  /**
   * Generate context-aware read response based on tool identity and filters
   * @param {string} toolId - Tool identifier
   * @param {Object} filters - Optional filters
   * @returns {Object} Read response data
   * @private
   */
  _generateReadResponse(toolId, filters = {}) {
    const type = toolId.replace(/-.*/, '') || toolId;

    const responses = {
      'customer': {
        totalCustomers: 1247,
        activeCustomers: 892,
        recentActivity: [
          { id: 'cust-001', action: 'signup', timestamp: new Date(Date.now() - 3600000).toISOString() }
        ]
      },
      'lead': {
        totalLeads: 563,
        qualifiedLeads: 128,
        conversionRate: 22.7
      },
      'report': {
        reportId: `report-${Date.now()}`,
        type: 'summary',
        metrics: { revenue: 285000, growth: 12.5 },
        generatedAt: new Date().toISOString()
      },
      'default': {
        result: `Query executed on tool ${toolId}`,
        filtersApplied: Object.keys(filters)
      }
    };

    return responses[type] || responses.default;
  }

  /**
   * Check execution limits for an agent
   * @param {string} agentId - Agent identifier
   * @returns {Object} Limit check result
   * @private
   */
  _checkExecutionLimit(agentId) {
    const limits = this.executionLimits.get(agentId);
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

  /**
   * Check rate limits for an agent
   * @param {string} agentId - Agent identifier
   * @returns {Object} Rate limit check result
   * @private
   */
  _checkRateLimit(agentId) {
    const limits = this.rateLimits.get(agentId);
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

  /**
   * Log tool execution
   * @param {string} executionId - Execution identifier
   * @param {string} agentId - Agent identifier
   * @param {string} toolId - Tool identifier
   * @param {string} status - Execution status
   * @param {Object} result - Execution result details
   * @private
   */
  logToolExecution(executionId, agentId, toolId, status, result = {}) {
    this.toolExecutionLog.set(executionId, {
      id: executionId,
      agentId,
      toolId,
      status,
      timestamp: new Date().toISOString(),
      ...result
    });

    this.audit(`tool_execution`, {
      executionId,
      agentId,
      toolId,
      status,
      timestamp: new Date().toISOString(),
      ...result
    });
  }

  /**
   * Get tool execution history
   * @param {string} agentId - Agent identifier (optional, filters by agent)
   * @returns {Array} Execution history
   */
  getExecutionHistory(agentId = null) {
    const history = [];
    for (const [id, entry] of this.toolExecutionLog) {
      if (!agentId || entry.agentId === agentId) {
        history.push(entry);
      }
    }
    history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return history;
  }

  /**
   * Get tool registration info
   * @param {string} toolId - Tool identifier (optional)
   * @returns {Object|Array} Tool registration info
   */
  getToolInfo(toolId = null) {
    if (toolId) {
      return this.toolRegistrations.get(toolId) || null;
    }
    return Array.from(this.toolRegistrations.values());
  }

  /**
   * Audit helper
   * @param {string} action - Audit action name
   * @param {Object} details - Audit details
   * @private
   */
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
