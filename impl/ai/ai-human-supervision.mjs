// Human Supervision for Padi Mi
// Approval dashboard, pending action queue, execution review, and emergency controls

export class AIHumanSupervision {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.pendingApprovals = new Map(); // approvalId -> approval request
    this.executionReviews = new Map(); // reviewId -> review record
    this.agentActivityMonitor = new Map(); // agentId -> activity summary
    this.emergencySuspensions = new Map(); // suspensionId -> suspension record
    this.approvalHistory = new Map(); // approvalId -> history
  }

  // ============================================================
  // Approval Request Management
  // ============================================================

  /**
   * Request human approval for a sensitive operation
   * @param {string} approvalId - Unique approval identifier
   * @param {string} agentId - Agent requesting the operation
   * @param {string} operation - Operation being requested
   * @param {string} tenantId - Tenant identifier
   * @param {string} reason - Reason for the operation
   * @param {string} riskLevel - Risk level ('low'|'medium'|'high'|'critical')
   * @param {number} expiryHours - Hours until approval expires (default 24)
   * @returns {Object} Approval request created
   */
  requestApproval(approvalId, agentId, operation, tenantId, reason, riskLevel = 'medium', expiryHours = 24) {
    // Check if there's already a pending or approved approval for this operation
    const existingKey = `${agentId}_${operation}_${tenantId}`;
    const existing = this.pendingApprovals.get(existingKey);
    if (existing && existing.status !== 'revoked') {
      return { success: false, reason: 'approval_already_pending', existingApproval: existing.id };
    }

    const approval = {
      id: approvalId,
      key: existingKey,
      status: 'pending',
      agentId,
      operation,
      tenantId,
      reason,
      riskLevel,
      requestedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expiryHours * 60 * 60 * 1000).toISOString(),
      approvedBy: null,
      approvedAt: null
    };

    this.pendingApprovals.set(existingKey, approval);

    // Also track in approval history
    this.approvalHistory.set(approvalId, {
      id: approvalId,
      action: 'approval_requested',
      agentId,
      operation,
      tenantId,
      riskLevel,
      requestedAt: approval.requestedAt,
      status: 'pending'
    });

    this.audit(`approval_requested`, {
      approvalId,
      agentId,
      operation,
      tenantId,
      riskLevel,
      requestedAt: approval.requestedAt
    });

    return {
      success: true,
      approvalId,
      approval,
      status: 'pending'
    };
  }

  /**
   * Approve a pending approval request
   * @param {string} approvalId - Approval identifier
   * @param {string} approvedBy - Who approved (e.g., 'human_manager', 'system_admin')
   * @returns {Object} Approval result
   */
  approveApproval(approvalId, approvedBy = 'human_manager') {
    const approval = this.pendingApprovals.get(approvalId);
    if (!approval) return { success: false, reason: 'approval_not_found' };

    if (new Date() > new Date(approval.expiresAt)) {
      approval.status = 'expired';
      this.audit(`approval_expired`, { approvalId, expiredAt: approval.expiresAt });
      return { success: false, reason: 'approval_expired' };
    }

    approval.status = 'approved';
    approval.approvedBy = approvedBy;
    approval.approvedAt = new Date().toISOString();

    // Track in approval history
    this.approvalHistory.set(approvalId, {
      ...this.approvalHistory.get(approvalId),
      action: 'approval_approved',
      approvedBy,
      approvedAt: approval.approvedAt
    });

    this.audit(`approval_approved`, {
      approvalId,
      approvedBy,
      approvedAt: approval.approvedAt,
      operation: approval.operation
    });

    return {
      success: true,
      approvalId,
      approvedBy,
      approvedAt: approval.approvedAt,
      operation: approval.operation
    };
  }

  /**
   * Revoke a pending approval request
   * @param {string} approvalId - Approval identifier
   * @returns {Object} Revocation result
   */
  revokeApproval(approvalId) {
    const approval = this.pendingApprovals.get(approvalId);
    if (!approval) return { success: false, reason: 'approval_not_found' };

    approval.status = 'revoked';

    this.audit(`approval_revoked`, { approvalId });

    return { success: true, approvalId, status: 'revoked' };
  }

  /**
   * Get pending approval requests
   * @param {string} agentId - Filter by agent (optional)
   * @param {string} tenantId - Filter by tenant (optional)
   * @returns {Array} Pending approvals
   */
  getPendingApprovals(agentId = null, tenantId = null) {
    const pending = [];
    for (const [key, approval] of this.pendingApprovals) {
      const matchesAgent = !agentId || approval.agentId === agentId;
      const matchesTenant = !tenantId || approval.tenantId === tenantId;
      if (matchesAgent && matchesTenant && approval.status === 'pending') {
        pending.push(approval);
      }
    }
    // Sort by expiry (soonest first)
    pending.sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt));
    return pending;
  }

  // ============================================================
  // Execution Review and Monitoring
  // ============================================================

  /**
   * Review a completed agent execution
   * @param {string} reviewId - Unique review identifier
   * @param {string} executionId - Execution being reviewed
   * @param {string} agentId - Agent that executed
   * @param {Object} result - Execution result
   * @param {boolean} approved - Whether the execution was approved
   * @param {string} reviewer - Who performed the review
   * @returns {Object} Review record
   */
  reviewExecution(reviewId, executionId, agentId, result, approved, reviewer = 'human_supervisor') {
    const review = {
      id: reviewId,
      executionId,
      agentId,
      result,
      approved,
      reviewer,
      reviewedAt: new Date().toISOString()
    };

    this.executionReviews.set(reviewId, review);

    this.audit(`execution_reviewed`, {
      reviewId,
      agentId,
      executionId,
      approved,
      reviewedAt: review.reviewedAt
    });

    return review;
  }

  /**
   * Get execution review
   * @param {string} reviewId - Review identifier
   * @returns {Object|undefined} Review record
   */
  getExecutionReview(reviewId) {
    return this.executionReviews.get(reviewId);
  }

  /**
   * Get all reviews for an agent
   * @param {string} agentId - Agent identifier
   * @returns {Array} Review records
   */
  getAgentReviews(agentId) {
    const reviews = [];
    for (const [id, review] of this.executionReviews) {
      if (review.agentId === agentId) {
        reviews.push(review);
      }
    }
    reviews.sort((a, b) => new Date(b.reviewedAt) - new Date(a.reviewedAt));
    return reviews;
  }

  /**
   * Monitor agent activity
   * @param {string} agentId - Agent identifier
   * @param {Object} activityData - Activity data point
   * @returns {Object} Updated activity monitor entry
   */
  monitorAgentActivity(agentId, activityData) {
    if (!this.agentActivityMonitor.has(agentId)) {
      this.agentActivityMonitor.set(agentId, {
        agentId,
        totalExecutions: 0,
        successfulExecutions: 0,
        failedExecutions: 0,
        totalExecutionTime: 0,
        lastActivity: null,
        operationHistogram: {}
      });
    }

    const monitor = this.agentActivityMonitor.get(agentId);
    monitor.totalExecutions++;
    
    if (activityData.successful) {
      monitor.successfulExecutions++;
    } else {
      monitor.failedExecutions++;
    }

    monitor.totalExecutionTime += activityData.executionTime || 0;
    monitor.lastActivity = activityData.timestamp || new Date().toISOString();

    // Update operation histogram
    const op = activityData.operation || 'unknown';
    if (!monitor.operationHistogram[op]) {
      monitor.operationHistogram[op] = 0;
    }
    monitor.operationHistogram[op]++;

    this.audit(`agent_activity_monitored`, {
      agentId,
      totalExecutions: monitor.totalExecutions,
      successRate: monitor.totalExecutions > 0 
        ? (monitor.successfulExecutions / monitor.totalExecutions * 100).toFixed(2) 
        : 0
    });

    return monitor;
  }

  /**
   * Get agent activity summary
   * @param {string} agentId - Agent identifier
   * @returns {Object|undefined} Activity monitor entry
   */
  getAgentActivitySummary(agentId) {
    return this.agentActivityMonitor.get(agentId);
  }

  // ============================================================
  // Emergency Suspension
  // ============================================================

  /**
   * Emergency suspend an agent
   * @param {string} suspensionId - Unique suspension identifier
   * @param {string} agentId - Agent to suspend
   * @param {string} reason - Suspension reason
   * @param {string} suspendedBy - Who suspended the agent
   * @param {number} durationHours - Duration in hours (0 = indefinite)
   * @returns {Object} Suspension record
   */
  emergencySuspendAgent(suspensionId, agentId, reason, suspendedBy, durationHours = 0) {
    const suspension = {
      id: suspensionId,
      agentId,
      reason,
      suspendedBy,
      suspendedAt: new Date().toISOString(),
      durationHours,
      durationEnd: durationHours > 0 
        ? new Date(Date.now() + durationHours * 60 * 60 * 1000).toISOString() 
        : null,
      isActive: true
    };

    this.emergencySuspensions.set(suspensionId, suspension);

    // Also update the agent's status via agent architecture if available
    const agentArch = this.dashboard.agentArchitecture;
    if (agentArch) {
      agentArch.suspendAgent(agentId, reason);
    }

    this.audit(`agent_emergency_suspended`, {
      suspensionId,
      agentId,
      reason,
      suspendedBy,
      durationHours,
      durationEnd: suspension.durationEnd
    });

    return {
      success: true,
      suspensionId,
      agentId,
      status: 'suspended',
      durationEnd: suspension.durationEnd
    };
  }

  /**
   * Resume a suspended agent
   * @param {string} suspensionId - Suspension identifier
   * @returns {Object} Resumption result
   */
  resumeAgent(suspensionId) {
    const suspension = this.emergencySuspensions.get(suspensionId);
    if (!suspension) return { success: false, reason: 'suspension_not_found' };

    suspension.isActive = false;
    suspension.resumedAt = new Date().toISOString();

    // Also resume via agent architecture if available
    const agentArch = this.dashboard.agentArchitecture;
    if (agentArch) {
      agentArch.activateAgent(suspension.agentId);
    }

    this.audit(`agent_resumed`, {
      suspensionId,
      agentId: suspension.agentId,
      resumedAt: suspension.resumedAt
    });

    return {
      success: true,
      suspensionId,
      agentId: suspension.agentId,
      status: 'active'
    };
  }

  /**
   * Check if an agent is suspended
   * @param {string} agentId - Agent identifier
   * @returns {Object} Suspension status
   */
  checkAgentSuspension(agentId) {
    for (const [, suspension] of this.emergencySuspensions) {
      if (suspension.agentId === agentId && suspension.isActive) {
        const now = new Date();
        const durationEnd = suspension.durationEnd 
          ? new Date(suspension.durationEnd) 
          : null;
        
        return {
          isSuspended: true,
          suspensionId: suspension.id,
          reason: suspension.reason,
          suspendedAt: suspension.suspendedAt,
          durationEnd: durationEnd,
          isIndefinite: !suspension.durationHours
        };
      }
    }
    return { isSuspended: false };
  }

  // ============================================================
  // Audit and Reporting
  // ============================================================

  getApprovalHistory(approvalId = null) {
    if (approvalId) {
      return this.approvalHistory.get(approvalId) || null;
    }
    return Array.from(this.approvalHistory.values());
  }

  getSuspensionHistory() {
    return Array.from(this.emergencySuspensions.values());
  }

  getActivitySummary(agentId = null) {
    if (agentId) {
      return this.getAgentActivitySummary(agentId);
    }
    // Return summaries for all monitored agents
    const summaries = [];
    for (const [id, monitor] of this.agentActivityMonitor) {
      summaries.push(monitor);
    }
    return summaries;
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
