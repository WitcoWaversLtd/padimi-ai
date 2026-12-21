// Workflow Engine Module for Padi Mi
// Foundations for business process automation

export class WorkflowEngine {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.workflows = new Map(); // workflowId -> workflow definition
    this.executions = new Map(); // executionId -> execution state
    this.triggers = new Map(); // triggerId -> trigger config
  }

  // Define a new workflow
  defineWorkflow(workflowId, config) {
    this.workflows.set(workflowId, {
      id: workflowId,
      name: config.name,
      description: config.description,
      steps: config.steps || [],
      triggers: config.triggers || [],
      tenantScoped: config.tenantScoped || true,
      status: 'defined',
      createdAt: new Date().toISOString(),
      lastExecuted: null
    });
    this.audit(`workflow_defined`, { workflowId, stepCount: config.steps?.length || 0 });
    return this.workflows.get(workflowId);
  }

  // Execute a workflow
  executeWorkflow(workflowId, data = {}, initiatingTenant = null) {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      return { status: 'error', message: 'workflow_not_found' };
    }

    const executionId = `${workflowId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.executions.set(executionId, {
      id: executionId,
      workflowId,
      data,
      tenantId: initiatingTenant || this.dashboard.config.tenantId,
      status: 'running',
      currentStep: 0,
      startedAt: new Date().toISOString(),
      completedAt: null,
      result: null
    });

    // Execute first step
    this._executeStep(executionId, 0);
    
    return { executionId, status: 'started' };
  }

  // _executeStep - run one step of the workflow
  _executeStep(executionId, stepIndex) {
    const execution = this.executions.get(executionId);
    const workflow = this.workflows.get(execution.workflowId);

    if (!execution || !workflow || stepIndex >= workflow.steps.length) {
      // Workflow complete
      this._completeExecution(executionId, 'completed');
      return;
    }

    const step = workflow.steps[stepIndex];
    execution.currentStep = stepIndex;
    execution.startedAt = new Date().toISOString();

    // In production, would execute step action (API call, database update, etc.)
    // For now, mark step as executed and move to next
    execution.currentStep = stepIndex;
    execution.lastStepExecuted = step.name || step.action || `step_${stepIndex}`;

    this.audit(`workflow_step_${executionId}_${stepIndex}`, {
      step,
      executionId,
      data: execution.data
    });

    // Move to next step
    this._executeStep(executionId, stepIndex + 1);
  }

  // Complete execution
  _completeExecution(executionId, status) {
    const execution = this.executions.get(executionId);
    if (execution) {
      execution.status = status;
      execution.completedAt = new Date().toISOString();
      this.audit(`workflow_${execution.workflowId}_${status}`, { executionId });
    }
  }

  // Trigger a workflow from an event
  triggerWorkflow(triggerId, data) {
    const trigger = this.triggers.get(triggerId);
    if (trigger) {
      return this.executeWorkflow(trigger.workflowId, data, trigger.tenantId);
    }
    return { status: 'error', message: 'trigger_not_found' };
  }

  // Audit
  audit(action, details = {}) {
    this.dashboard.audit(`${action}`, { ...details, tenantId: this.dashboard.config.tenantId });
  }
