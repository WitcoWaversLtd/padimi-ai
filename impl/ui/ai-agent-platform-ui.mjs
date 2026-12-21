// AI Agent Platform User Interface for Padi Mi
// Console-based UI for agent creation, configuration, monitoring, and control

export class AIAgentPlatformUI {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.providerManager = dashboard.aiProviderManager;
    // Use existing agent architecture instance, or create a default minimal one
    if (dashboard.agentArchitecture) {
      this.agentArchitecture = dashboard.agentArchitecture;
    } else {
      this.agentArchitecture = {
        configureAgent() { return null; },
        getAgent() { return null; },
        canAgentPerform() { return { allowed: false, reason: 'agent_not_configured' }; },
        classifyTool() {},
        requestApproval() { return { approvalKey: null, status: 'pending', expiresAt: null }; },
        approveOperation() { return { success: false, reason: 'approval_not_found' }; },
        revokeApproval() { return { success: false, reason: 'approval_not_found' }; },
        setPermissionExpiry() {},
        revokeAgentPermissions() { return { success: false, reason: 'agent_not_configured' }; },
        activateAgent() { return { success: false, reason: 'agent_not_configured' }; },
        suspendAgent() { return { success: false, reason: 'agent_not_configured' }; },
        terminateAgent() { return { success: false, reason: 'agent_not_configured' }; },
        getAgentStatus() { return { success: false, reason: 'agent_not_configured' }; },
        listAgents() { return []; },
        setExecutionLimit() {},
        setRateLimit() {},
        getTenantPermissions() { return { allowedOperations: [], restrictedOperations: [], approvalRequired: [], expiryDays: null }; },
        revokeAgentOperation() { return { success: false, reason: 'agent_not_configured' }; },
        hasToolClassification() { return false; },
        logAgentExecution() {},
        getExecutionHistory() { return []; },
        setExecutionLimit() {},
        setRateLimit() {},
        audit() {},
      };
    }
    this.toolExecutionEngine = dashboard.toolExecutionEngine;
    this.businessTemplates = dashboard.businessAgentTemplates;
    this.multiAgentCoordination = dashboard.multiAgentCoordination;
    this.humanSupervision = dashboard.humanSupervision;
  }

  // ============================================================
  // Agent Management Interface
  // ============================================================

  /**
   * Display agent creation menu
   */
  async showAgentCreationMenu() {
    console.log('\n=== Create AI Agent ===');
    const name = await this.prompt('Agent name: ');
    const type = await this.prompt('Agent type (sales/customer_service/finance/bi/marketing/hr/project_management/data_analysis/it_support): ');
    const tenantScopes = await this.prompt('Tenant scopes (comma-separated, or "all"): ');
    const allowedOps = await this.prompt('Allowed operations (comma-separated): ');
    const restrictedOps = await this.prompt('Restricted operations (comma-separated, optional, press enter to skip): ');
    const approvalRequired = await this.prompt('Approval required operations (comma-separated, optional): ');
    const expiryDays = await this.prompt('Expiry days (optional, press enter to skip): ');

    const config = {
      name,
      type: type || 'general',
      tenantScopes: tenantScopes ? tenantScopes.split(',').map(s => s.trim()) : ['default'],
      allowedOperations: allowedOps ? allowedOps.split(',').map(s => s.trim()) : [],
      restrictedOperations: restrictedOps && restrictedOps.trim() ? restrictedOps.split(',').map(s => s.trim()) : [],
      approvalRequired: approvalRequired && approvalRequired.trim() ? approvalRequired.split(',').map(s => s.trim()) : [],
      expiryDays: expiryDays && !isNaN(parseInt(expiryDays)) ? parseInt(expiryDays) : null
    };

    try {
      const agent = this.agentArchitecture.configureAgent(`agent-${Date.now()}`, config);
      const status = await this.agentArchitecture.activateAgent(agent.id);
      console.log(`\n✓ Agent "${agent.name}" created and activated (ID: ${agent.id})`);
      console.log('  Type:', agent.type);
      console.log('  Scopes:', agent.tenantScopes);
      console.log('  Allowed operations:', agent.allowedOperations.length);
      console.log('  Restricted operations:', agent.restrictedOperations.length);
    } catch (error) {
      console.error('\n✗ Failed to create agent:', error.message);
    }
  }

  /**
   * Display agent status and management menu
   */
  async showAgentManagementMenu() {
    let choice;
    do {
      console.log('\n=== Agent Management ===');
      console.log('1. List all agents');
      console.log('2. Check agent status');
      console.log('3. Activate agent');
      console.log('4. Suspend agent');
      console.log('5. Terminate agent');
      console.log('6. Go back');
      
      choice = await this.prompt('Enter choice (1-6): ');
      
      switch (choice) {
        case '1':
          await this.listAgents();
          break;
        case '2':
          const agentId = await this.prompt('Enter agent ID: ');
          const status = this.agentArchitecture.getAgentStatus(agentId);
          console.log(`Status for ${agentId}:`, status.status);
          break;
        case '3':
          const activateId = await this.prompt('Enter agent ID to activate: ');
          const activateResult = this.agentArchitecture.activateAgent(activateId);
          console.log('Activate result:', activateResult.success ? '✓ Activated' : '✗ Failed:', activateResult.reason);
          break;
        case '4':
          const suspendId = await this.prompt('Enter agent ID to suspend: ');
          const suspendResult = this.agentArchitecture.suspendAgent(suspendId);
          console.log('Suspend result:', suspendResult.success ? '✓ Suspended' : '✗ Failed:', suspendResult.reason);
          break;
        case '5':
          const terminateId = await this.prompt('Enter agent ID to terminate: ');
          const terminateResult = this.agentArchitecture.terminateAgent(terminateId);
          console.log('Terminate result:', terminateResult.success ? '✓ Terminated' : '✗ Failed:', terminateResult.reason);
          break;
        case '6':
          return;
        default:
          console.log('✗ Invalid choice');
      }
    } while (choice !== '6');
  }

  async listAgents() {
    const agents = this.agentArchitecture.listAgents();
    console.log('\n=== All Agents ===');
    if (agents.length === 0) {
      console.log('No agents found.');
      return;
    }
    agents.forEach(a => {
      console.log(`\nID: ${a.id}`);
      console.log(`  Name: ${a.name}`);
      console.log(`  Type: ${a.type}`);
      console.log(`  Status: ${a.status}`);
      console.log(`  Tenant scopes: ${a.tenantScopes.join(', ')}`);
      console.log(`  Allowed ops: ${a.allowedOperations.length}`);
      console.log(`  Executions: ${a.executionCount}`);
    });
  }

  // ============================================================
  // Tool Configuration Interface
  // ============================================================

  /**
   * Show tool registration menu
   */
  async showToolRegistrationMenu() {
    console.log('\n=== Register Tool ===');
    const toolName = await this.prompt('Tool name: ');
    const toolType = await this.prompt('Tool type (read/write/admin/api): ');
    const allowedAgents = await this.prompt('Allowed agents (comma-separated, or "all"): ');
    const parametersStr = await this.prompt('Parameter definitions (JSON string, optional): ');
    const description = await this.prompt('Tool description (optional): ');

    const params = parametersStr && parametersStr.trim() 
      ? JSON.parse(parametersStr) 
      : {};

    try {
      const result = this.toolExecutionEngine.registerTool(toolName, {
        type: toolType || 'read',
        allowedAgents: allowedAgents || ['*'],
        parameters: params,
        description: description || ''
      });
      console.log(`\n✓ Tool "${toolName}" registered (ID: ${toolName})`);
      console.log('  Type:', this.toolExecutionEngine.toolRegistrations.get(toolName).type);
      console.log('  Approval required:', this.toolExecutionEngine.toolRegistrations.get(toolName).approvalRequired);
    } catch (error) {
      console.error('\n✗ Failed to register tool:', error.message);
    }
  }

  /**
   * Show tool execution interface
   */
  async showToolExecutionMenu() {
    console.log('\n=== Execute Tool ===');
    
    const toolId = await this.prompt('Tool ID: ');
    const agentId = await this.prompt('Agent ID: ');
    const tenantId = await this.prompt('Tenant ID: ');
    
    const argsStr = await this.prompt('Arguments (JSON): ');
    const args = argsStr && argsStr.trim() ? JSON.parse(argsStr) : {};
    
    const optionsStr = await this.prompt('Options (JSON, optional, press enter to skip): ');
    const options = optionsStr && optionsStr.trim() ? JSON.parse(optionsStr) : {};

    try {
      const execId = `exec-${Date.now()}`;
      const result = await this.toolExecutionEngine.executeTool(
        execId,
        agentId,
        toolId,
        tenantId,
        args,
        options
      );
      
      console.log('\n=== Execution Result ===');
      console.log('Success:', result.success);
      if (result.success) {
        console.log('Result:', JSON.stringify(result.result, null, 2));
        console.log('Sanitized args:', JSON.stringify(result.sanitizedArgs, null, 2));
      } else {
        console.log('Error:', result.error);
        console.log('Details:', JSON.stringify(result.details, null, 2));
      }
    } catch (error) {
      console.error('\n✗ Execution failed:', error.message);
    }
  }

  // ============================================================
  // Business Agent Templates
  // ============================================================

  /**
   * Show business agent template menu
   */
  async showBusinessAgentMenu() {
    console.log('\n=== Business Agent Templates ===');
    const templates = this.businessTemplates.listTemplates();
    
    templates.forEach((name, index) => {
      const displayIndex = index + 1;
      console.log(`${displayIndex}. ${name}`);
    });
    console.log(`${templates.length + 1}. Custom configuration`);
    console.log(`${templates.length + 2}. Go back`);

    const choice = await this.prompt(`Enter choice (1-${templates.length + 2}): `);
    const idx = parseInt(choice);

    if (idx >= 1 && idx <= templates.length) {
      const templateName = templates[idx - 1];
      const template = this.businessTemplates[templateName]();
      console.log(`\n=== ${template.name} ===`);
      console.log('Type:', template.type);
      console.log('Capabilities:', template.capabilities.join(', '));
      console.log('Allowed operations:', template.allowedOperations.length);
      console.log('Restricted operations:', template.restrictedOperations.length);
      console.log('Approval required:', template.approvalRequired.length);

      // Ask if user wants to create agent from this template
      const createChoice = await this.prompt('\nCreate agent from this template? (y/n): ');
      if (createChoice.toLowerCase() === 'y') {
        const customName = await this.prompt('Custom name (or press enter to use template name): ');
        const agentConfig = this.businessTemplates.createAgentFromTemplate(templateName, {
          name: customName || template.name
        });
        try {
          const agent = this.agentArchitecture.configureAgent(`agent-${Date.now()}`, agentConfig);
          const status = await this.agentArchitecture.activateAgent(agent.id);
          console.log(`\n✓ Agent "${agent.name}" created from "${templateName}" template`);
        } catch (error) {
          console.error('\n✗ Failed to create agent:', error.message);
        }
      }
    } else if (idx === templates.length + 1) {
      // Custom configuration - show all template details for reference
      console.log('\n--- Available Templates ---');
      for (const t of templates) {
        const template = this.businessTemplates[t]();
        console.log(`\n${t}:`);
        console.log(`  Type: ${template.type}`);
        console.log(`  Allowed ops: ${template.allowedOperations.length}`);
        console.log(`  Restricted ops: ${template.restrictedOperations.length}`);
      }
    } else if (idx === templates.length + 2) {
      return;
    } else {
      console.log('✗ Invalid choice');
    }
  }

  // ============================================================
  // Multi-Agent Coordination
  // ============================================================

  /**
   * Show multi-agent coordination menu
   */
  async showMultiAgentMenu() {
    console.log('\n=== Multi-Agent Coordination ===');
    let choice;
    do {
      console.log('1. Register collaboration');
      console.log('2. Check collaboration compatibility');
      console.log('3. Delegate task');
      console.log('4. Add task to queue');
      console.log('5. Complete task');
      console.log('6. Fail task');
      console.log('6. Get execution history');
      console.log('7. Go back');

      choice = await this.prompt('Enter choice (1-7): ');

      switch (choice) {
        case '1':
          const agent1 = await this.prompt('Agent 1 ID: ');
          const agent2 = await this.prompt('Agent 2 ID: ');
          const collabResult = this.multiAgentCoordination.registerCollaboration(agent1, agent2);
          console.log('Collaboration result:', collabResult.success ? '✓ Registered' : '✗ Failed:', collabResult.reason);
          break;
        case '2':
          const a1 = await this.prompt('Agent 1 ID: ');
          const a2 = await this.prompt('Agent 2 ID: ');
          const canCollab = this.multiAgentCoordination.canCollaborate(a1, a2);
          console.log('Can collaborate:', canCollab.canCollaborate ? '✓ Yes' : '✗ No');
          if (!canCollab.canCollaborate) {
            console.log('Reason:', canCollab.reason);
          }
          break;
        case '3':
          const from = await this.prompt('From agent ID: ');
          const to = await this.prompt('To agent ID: ');
          const taskId = await this.prompt('Task ID: ');
          const taskDetailsStr = await this.prompt('Task details (JSON): ');
          const taskDetails = taskDetailsStr && taskDetailsStr.trim() ? JSON.parse(taskDetailsStr) : {};
          const delegation = this.multiAgentCoordination.delegateTask(from, to, taskId, taskDetails);
          console.log('Delegation result:', delegation.success ? '✓ Delegated' : '✗ Failed:', delegation.reason);
          console.log('Delegation ID:', delegation.delegationId);
          break;
        case '4':
          const queueAgent = await this.prompt('Agent ID: ');
          const queueTaskId = await this.prompt('Task ID: ');
          const taskType = await this.prompt('Task type: ');
          const taskPriority = await this.prompt('Task priority: ');
          const queued = this.multiAgentCoordination.addToTaskQueue(queueAgent, taskId, {
            type: taskType,
            priority: taskPriority
          });
          console.log('Queue result:', queued.success ? '✓ Queued' : '✗ Failed:', queued.reason);
          break;
        case '5':
          const completeAgent = await this.prompt('Agent ID: ');
          const completeTaskId = await this.prompt('Task ID: ');
          const completeResultStr = await this.prompt('Result (JSON): ');
          const completeResult = completeResultStr && completeResultStr.trim() ? JSON.parse(completeResultStr) : { success: true };
          const complete = this.multiAgentCoordination.completeTask(completeAgent, completeTaskId, completeResult);
          console.log('Completion result:', complete.success ? '✓ Completed' : '✗ Failed:', complete.reason);
          break;
        case '6':
          const failAgent = await this.prompt('Agent ID: ');
          const failTaskId = await this.prompt('Task ID: ');
          const errorStr = await this.prompt('Error message: ');
          const failResult = this.multiAgentCoordination.failTask(failAgent, failTaskId, new Error(errorStr));
          console.log('Failure result:', failResult.success ? '✓ Marked as failed' : '✗ Failed:', failResult.reason);
          break;
        case '7':
          const histAgent = await this.prompt('Agent ID (optional, press enter for all): ');
          const history = histAgent ? this.multiAgentCoordination.getExecutionHistory(histAgent) : this.multiAgentCoordination.getExecutionHistory();
          console.log(`\n=== Execution History (${history.length} entries) ===`);
          history.slice(0, 5).forEach(h => {
            console.log(`\n${h.id.substring(0, 20)}...`);
            console.log(`  Status: ${h.status}`);
            console.log(`  Completed: ${h.completedAt || h.failedAt}`);
          });
          if (history.length > 5) {
            console.log(`... and ${history.length - 5} more entries`);
          }
          break;
        case '8':
          return;
        default:
          console.log('✗ Invalid choice');
      }
    } while (choice !== '8');
  }

  // ============================================================
  // Human Supervision Interface
  // ============================================================

  /**
   * Show human supervision menu
   */
  async showSupervisionMenu() {
    console.log('\n=== Human Supervision ===');
    let choice;
    do {
      console.log('1. Request approval');
      console.log('2. Approve pending operation');
      console.log('3. Revoke approval');
      console.log('4. Get pending approvals');
      console.log('5. Monitor agent activity');
      console.log('6. Emergency suspend agent');
      console.log('7. Resume suspended agent');
      console.log('8. Check agent suspension');
      console.log('9. Get approval history');
      console.log('99. Go back');

      choice = await this.prompt('Enter choice (1-99): ');

      switch (choice) {
        case '1':
          const approvalId = await this.prompt('Approval ID: ');
          const agentId = await this.prompt('Agent ID: ');
          const operation = await this.prompt('Operation: ');
          const tenantId = await this.prompt('Tenant ID: ');
          const reason = await this.prompt('Reason: ');
          const riskLevel = await this.prompt('Risk level (low/medium/high/critical): ') || 'medium';
          const expiryStr = await this.prompt('Expiry hours (default 24): ') || '24';
          const expiryHours = parseInt(expiryStr) || 24;
          
          const approval = this.humanSupervision.requestApproval(
            approvalId,
            agentId,
            operation,
            tenantId,
            reason,
            riskLevel,
            expiryHours
          );
          console.log('Approval result:', approval.success ? '✓ Requested' : '✗ Failed:', approval.reason);
          console.log('Status:', approval.status, '| Risk:', approval.approval.riskLevel);
          break;
        case '2':
          const approveId = await this.prompt('Approval ID to approve: ');
          const approveResult = this.humanSupervision.approveApproval(approveId);
          console.log('Approve result:', approveResult.success ? '✓ Approved' : '✗ Failed:', approveResult.reason);
          console.log('Approved by:', approveResult.approvedBy);
          break;
        case '3':
          const revokeId = await this.prompt('Approval ID to revoke: ');
          const revokeResult = this.humanSupervision.revokeApproval(revokeId);
          console.log('Revoke result:', revokeResult.success ? '✓ Revoked' : '✗ Failed:', revokeResult.reason);
          break;
        case '4':
          const agentFilter = await this.prompt('Filter by agent ID (optional, press enter for all): ');
          const pending = this.humanSupervision.getPendingApprovals(agentFilter || null);
          console.log(`\n=== Pending Approvals (${pending.length}) ===`);
          pending.forEach((a, i) => {
            console.log(`\n${i + 1}. ${a.id}`);
            console.log(`   Operation: ${a.operation}`);
            console.log(`   Risk: ${a.riskLevel}`);
            console.log(`   Expires: ${a.expiresAt}`);
            console.log(`   Requested: ${a.requestedAt}`);
          });
          break;
        case '5':
          const monitorAgent = await this.prompt('Agent ID to monitor: ');
          const summary = this.humanSupervision.getAgentActivitySummary(monitorAgent);
          if (summary) {
            console.log(`\n=== Activity Summary for ${monitorAgent} ===`);
            console.log(`  Total executions: ${summary.totalExecutions}`);
            console.log(`  Successful: ${summary.successfulExecutions}`);
            console.log(`  Failed: ${summary.failedExecutions}`);
            console.log(`  Success rate: ${((summary.successfulExecutions / summary.totalExecutions) * 100).toFixed(1)}%`);
            console.log(`  Last activity: ${summary.lastActivity || 'N/A'}`);
          } else {
            console.log('No activity data found for this agent');
          }
          break;
        case '6':
          const suspendId = await this.prompt('Suspension ID: ');
          const agentToSuspend = await this.prompt('Agent ID to suspend: ');
          const suspendReason = await this.prompt('Suspension reason: ');
          const suspendBy = await this.prompt('Suspended by: ') || 'system_admin';
          const durationStr = await this.prompt('Duration in hours (0 = indefinite): ') || '0';
          const durationHours = parseInt(durationStr) || 0;
          
          const suspendResult = this.humanSupervision.emergencySuspendAgent(
            suspendId,
            agentToSuspend,
            suspendReason,
            suspendBy,
            durationHours
          );
          console.log('Suspend result:', suspendResult.success ? '✓ Suspended' : '✗ Failed:', suspendResult.reason);
          console.log('Status:', suspendResult.status);
          if (suspendResult.durationEnd) {
            console.log('Duration ends:', suspendResult.durationEnd);
          }
          break;
        case '8':
          const resumeId = await this.prompt('Suspension ID to resume: ');
          const resumeResult = this.humanSupervision.resumeAgent(resumeId);
          console.log('Resume result:', resumeResult.success ? '✓ Resumed' : '✗ Failed:', resumeResult.reason);
          console.log('Status after resume:', resumeResult.status);
          break;
        case '9':
          const checkAgent = await this.prompt('Agent ID to check: ');
          const suspensionCheck = this.humanSupervision.checkAgentSuspension(checkAgent);
          if (suspensionCheck.isSuspended) {
            console.log('\n⚠ Agent is SUSPENDED');
            console.log('Reason:', suspensionCheck.reason);
            console.log('Suspended at:', suspensionCheck.suspendedAt);
            console.log('Duration ends:', suspensionCheck.durationEnd || 'indefinite');
          } else {
            console.log('✓ Agent is active');
          }
          break;
        case '9':
          const histType = await this.prompt('History type (approvals/executions, press enter for all): ');
          let history;
          if (histType === 'approvals') {
            history = this.humanSupervision.getApprovalHistory();
          } else if (histType === 'executions') {
            history = this.humanSupervision.getExecutionHistory();
          } else {
            const approvalHistory = this.humanSupervision.getApprovalHistory();
            const executionHistory = this.humanSupervision.getExecutionHistory();
            history = { approvals: approvalHistory, executions: executionHistory };
          }
          
          console.log(`\n=== History ===`);
          if (histType === 'approvals' || histType === 'all') {
            console.log(`\nApproval history (${history.approvals ? history.approvals.length : 0} entries):`);
            if (history.approvals) {
              history.approvals.slice(0, 5).forEach((a, i) => {
                console.log(`\n${i + 1}. ${a.id}`);
                console.log(`   Operation: ${a.operation}`);
                console.log(`   Status: ${a.status}`);
                console.log(`   Risk: ${a.riskLevel}`);
              });
              if (history.approvals.length > 5) {
                console.log(`  ... and ${history.approvals.length - 5} more`);
              }
            }
          }
          if (histType === 'executions' || histType === 'all') {
            console.log(`\nExecution history (${history.executions ? history.executions.length : 0} entries):`);
            if (history.executions) {
              history.executions.slice(0, 5).forEach((e, i) => {
                console.log(`\n${i + 1}. ${e.id.substring(0, 20)}...`);
                console.log(`  Status: ${e.status}`);
                console.log(`  Agent: ${e.agentId}`);
              });
              if (history.executions.length > 5) {
                console.log(`  ... and ${history.executions.length - 5} more`);
              }
            }
          }
          break;
        case '99':
          return;
        default:
          console.log('✗ Invalid choice');
      }
    } while (choice !== '99');
  }

  // ============================================================
  // Utility methods
  // ============================================================

  async prompt(message) {
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    return new Promise((resolve) => {
      readline.question(message, (answer) => {
        readline.close();
        resolve(answer.trim());
      });
    });
  }
}
