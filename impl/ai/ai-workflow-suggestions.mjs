// AI-Enhanced Workflow Suggestions Module for Padi Mi
// Provides workflow recommendations, optimization patterns, and predictive analysis
// based on integration activity and tenant-specific operational data.

import { getIntegrationExecutionsByTenant, getIntegrationExecution } from '../integration/integration-framework.mjs';

const parseConfig = (config) => {
  if (config == null) return {};
  if (typeof config === 'object') return config;
  if (typeof config === 'string') return JSON.parse(config);
  return {};
};

/**
 * Intelligent Workflow Suggestions Service
 * Analyzes integration execution patterns and provides recommendations
 * for workflow improvements, automation patterns, and bottleneck reduction.
 * All suggestions are tenant-specific and explainable.
 */
export class AIWorkflowSuggestions {
  constructor(dashboard) {
    this.dashboard = dashboard;
  }

  /**
   * Analyze integration execution history and provide recommendations
   * @param {string} tenantId - Tenant identifier for analysis
   * @param {number} lookbackDays - Number of days to analyze (default 30)
   * @returns {Array} Workflow recommendations
   */
  analyzeIntegrationActivity(tenantId, lookbackDays = 30) {
    const executions = getIntegrationExecutionsByTenant(tenantId);
    const now = new Date();
    const lookbackCutoff = new Date(now.getTime() - lookbackDays * 24 * 60 * 60 * 1000);

    // Filter executions within lookback period
    const recentExecutions = executions.filter(e => {
      const startedAt = e.startedAt ? new Date(e.startedAt) : null;
      return startedAt && startedAt >= lookbackCutoff;
    });

    const recommendations = [];

    if (recentExecutions.length === 0) {
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'data',
        message: 'No integration executions found in the last ' + lookbackDays + ' days',
        detail: 'No data available for analysis. Ensure integrations are configured and executing.',
        suggestion: 'Configure integrations and verify they are executing successfully.',
        explainable: true,
        tenantSpecific: true
      });
      return recommendations;
    }

    // 1. Failure pattern analysis
    const failedExecutions = recentExecutions.filter(e => e.status === 'failed');
    const successExecutions = recentExecutions.filter(e => e.status === 'completed');

    if (failedExecutions.length > 0) {
      const failureRate = (failedExecutions.length / recentExecutions.length) * 100;
      recommendations.push({
        type: 'warning',
        priority: failureRate > 50 ? 'high' : 'medium',
        category: 'stability',
        message: 'Integration failure rate analysis',
        detail: 'Of ' + recentExecutions.length + ' executions, ' + failedExecutions.length + ' failed (' + failureRate.toFixed(1) + '%)',
        suggestion: 'Review failed integration configurations. Check connector credentials, endpoint URLs, and network connectivity.',
        explainable: true,
        tenantSpecific: true,
        failureRate: failureRate,
        failureCount: failedExecutions.length
      });
    }

    if (successExecutions.length > 0) {
      const successRate = (successExecutions.length / recentExecutions.length) * 100;
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'performance',
        message: 'Success rate analysis',
        detail: successRate.toFixed(1) + '% of executions succeeded (' + successExecutions.length + '/' + recentExecutions.length + ')',
        suggestion: 'Monitor continuing success rate. Consider expanding successful integrations to related processes.',
        explainable: true,
        tenantSpecific: true,
        successRate: successRate
      });
    }

    // 2. Identify repetitive operations (same operation executed multiple times)
    const operationCounts = {};
    recentExecutions.forEach(e => {
      const op = e.operation || 'unknown';
      operationCounts[op] = (operationCounts[op] || 0) + 1;
    });

    const repetitiveOperations = Object.entries(operationCounts)
      .filter(([_, count]) => count >= 3)
      .sort((a, b) => b[1] - a[1]);

    if (repetitiveOperations.length > 0) {
      recommendations.push({
        type: 'info',
        priority: 'medium',
        category: 'automation',
        message: 'Repetitive operation detection',
        detail: 'Found ' + repetitiveOperations.length + ' operation(s) executed repeatedly (' + repetitiveOperations.map(([op, count]) => op + ':' + count + 'x').join(', ') + ')',
        suggestion: 'Consider automating these repetitive operations via workflows. Map the steps and create a reusable workflow template.',
        explainable: true,
        tenantSpecific: true,
        repetitiveOperations: repetitiveOperations.slice(0, 5).map(([op, count]) => ({ operation: op, count }))
      });
    }

    // 3. Identify slow executions (if timing data available)
    const slowExecutions = recentExecutions.filter(e => e.error_message && e.error_message.includes('timeout') || (e.startedAt && e.completedAt && new Date(e.completedAt) - new Date(e.startedAt) > 30000));
    
    if (slowExecutions.length > 0) {
      recommendations.push({
        type: 'warning',
        priority: 'medium',
        category: 'performance',
        message: 'Slow execution detection',
        detail: slowExecutions.length + ' execution(s) exceeded 30-second threshold',
        suggestion: 'Review integration timeouts and consider increasing timeout settings or optimizing API requests.',
        explainable: true,
        tenantSpecific: true,
        slowCount: slowExecutions.length
      });
    }

    // 4. Identify operations that only exist on one tenant (potential for cross-tenant sharing)
    const tenantOperationMap = {};
    recentExecutions.forEach(e => {
      const tenant = e.tenantId || 'unknown';
      const op = e.operation || 'unknown';
      if (!tenantOperationMap[tenant]) tenantOperationMap[tenant] = {};
      tenantOperationMap[tenant][op] = (tenantOperationMap[tenant][op] || 0) + 1;
    });

    // Check for operations that exist on only one tenant
    const uniqueToTenant = [];
    for (const [tenant, ops] of Object.entries(tenantOperationMap)) {
      const totalAcrossTenants = Object.values(tenantOperationMap).reduce((sum, tOps) => sum + (tOps[ops] || 0), 0);
      if (totalAcrossTenants === ops && ops >= 2) {
        uniqueToTenant.push({ tenant, operations: ops });
      }
    }

    if (uniqueToTenant.length > 0) {
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'shared_processes',
        message: 'Cross-tenant opportunity identification',
        detail: uniqueToTenant.length + ' operation pattern(s) found unique to specific tenant(s)',
        suggestion: 'Verify if these tenant-specific operations could benefit from shared workflows or data models with proper isolation.',
        explainable: true,
        tenantSpecific: true,
        uniqueToTenant: uniqueToTenant.slice(0, 3)
      });
    }

    // 5. Time-based patterns (executions by hour/day)
    const hourCounts = {};
    recentExecutions.forEach(e => {
      if (e.startedAt) {
        const hour = new Date(e.startedAt).getHours();
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      }
    });

    const peakHours = Object.entries(hourCounts)
      .filter(([_hour, count]) => count >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    if (peakHours.length > 0) {
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'timing',
        message: 'Peak execution time analysis',
        detail: 'Most executions occur during hours ' + peakHours.map(([hour, count]) => hour + ':00 (' + count + 'x)').join(', '),
        suggestion: 'Consider scheduling non-critical operations outside peak hours to reduce resource contention.',
        explainable: true,
        tenantSpecific: true,
        peakHours: peakHours.map(([hour, count]) => ({ hour, count }))
      });
    }

    // Sort by priority (high first, then medium, then low, then info)
    const priorityOrder = { high: 0, medium: 1, low: 2, info: 3 };
    recommendations.sort((a, b) => (priorityOrder[a.priority] || 99) - (priorityOrder[b.priority] || 99));

    return recommendations;
  }

  /**
   * Provide workflow optimization recommendations based on execution patterns
   * @param {string} tenantId - Tenant identifier
   * @param {Object} options - Additional options
   * @returns {Array} Workflow optimization recommendations
   */
  optimizeWorkflows(tenantId, options = {}) {
    const executions = getIntegrationExecutionsByTenant(tenantId);
    const now = new Date();
    const lookbackCutoff = new Date(now.getTime() - (options.lookbackDays || 30) * 24 * 60 * 60 * 1000);

    const recentExecutions = executions.filter(e => {
      const startedAt = e.startedAt ? new Date(e.startedAt) : null;
      return startedAt && startedAt >= lookbackCutoff;
    });

    const recommendations = [];

    if (recentExecutions.length === 0) {
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'data',
        message: 'No integration data available for workflow optimization',
        detail: 'Cannot provide optimization recommendations without integration execution data.',
        suggestion: 'Configure integrations and allow them to execute successfully before requesting optimization.',
        explainable: true,
        tenantSpecific: true
      });
      return recommendations;
    }

    // 1. Identify opportunities for workflow consolidation
    const operationGroups = {};
    recentExecutions.forEach(e => {
      const op = e.operation || 'unknown';
      if (!operationGroups[op]) operationGroups[op] = [];
      operationGroups[op].push(e);
    });

    // Find operations that could be consolidated into workflows
    const consolidatable = Object.entries(operationGroups)
      .filter(([op, executions]) => executions.length >= 2 && executions.length <= 10)
      .sort((a, b) => b[1].length - a[1].length);

    if (consolidatable.length > 0) {
      recommendations.push({
        type: ' suggestion',
        priority: 'medium',
        category: 'workflow_consolidation',
        message: 'Workflow consolidation opportunity',
        detail: consolidatable.length + ' operation pattern(s) executed multiple times could be consolidated into reusable workflows',
        suggestion: 'Map the common steps across these executions and create a workflow template. This reduces redundancy and improves consistency.',
        explainable: true,
        tenantSpecific: true,
        consolidatable: consolidatable.slice(0, 5).map(([op, execs]) => ({
          operation: op,
          executionCount: execs.length,
          exampleExecutions: execs.slice(0, 2).map(e => e.executionId)
        }))
      });
    }

    // 2. Identify operations that would benefit from error handling workflows
    const failedByOperation = {};
    recentExecutions.forEach(e => {
      if (e.status === 'failed' && e.operation) {
        failedByOperation[e.operation] = (failedByOperation[e.operation] || 0) + 1;
      }
    });

    const highFailureOps = Object.entries(failedByOperation)
      .filter(([_, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1]);

    if (highFailureOps.length > 0) {
      recommendations.push({
        type: 'warning',
        priority: 'high',
        category: 'error_handling',
        message: 'Error pattern analysis',
        detail: highFailureOps.length + ' operation(s) have multiple failures, suggesting need for dedicated error-handling workflows',
        suggestion: 'Create dedicated error-handling workflows for these operations. Include retry logic, fallback paths, and alerting.',
        explainable: true,
        tenantSpecific: true,
        highFailureOperations: highFailureOps.slice(0, 5).map(([op, count]) => ({ operation: op, failureCount: count }))
      });
    }

    // 3. Identify operations that could benefit from batched processing
    const volumeByOperation = {};
    recentExecutions.forEach(e => {
      const op = e.operation || 'unknown';
      volumeByOperation[op] = (volumeByOperation[op] || 0) + 1;
    });

    const highVolumeOps = Object.entries(volumeByOperation)
      .filter(([_, count]) => count >= 5)
      .sort((a, b) => b[1] - a[1]);

    if (highVolumeOps.length > 0) {
      recommendations.push({
        type: 'info',
        priority: 'medium',
        category: 'batching',
        message: 'High-volume operation analysis',
        detail: highVolumeOps.length + ' operation(s) executed frequently (' + highVolumeOps.map(([op, count]) => op + ':' + count + 'x').join(', ') + ')',
        suggestion: 'Consider implementing batched processing or queue-based handling for these high-volume operations to improve throughput and reliability.',
        explainable: true,
        tenantSpecific: true,
        highVolumeOperations: highVolumeOps.slice(0, 5).map(([op, count]) => ({ operation: op, volume: count }))
      });
    }

    // 4. Identify operations that could be scheduled/triggered
    const hourCounts = {};
    recentExecutions.forEach(e => {
      if (e.startedAt) {
        const hour = new Date(e.startedAt).getHours();
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      }
    });

    const consistentHours = Object.entries(hourCounts)
      .filter(([_hour, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1]);

    if (consistentHours.length >= 2) {
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'scheduling',
        message: 'Consistent execution timing',
        detail: 'Integrations execute consistently around ' + consistentHours.slice(0, 3).map(([h, c]) => h + ':00').join(', '),
        suggestion: 'Consider implementing scheduled triggers for these operations rather than event-driven or manual execution.',
        explainable: true,
        tenantSpecific: true
      });
    }

    recommendations.sort((a, b) => {
      const po = { high: 0, medium: 1, low: 2, info: 3 };
      return po[b.priority] - po[a.priority];
    });

    return recommendations;
  }

  /**
   * Provide predictive failure analysis based on execution patterns
   * @param {string} tenantId - Tenant identifier
   * @returns {Array} Predictive failure analysis results
   */
  predictiveFailureAnalysis(tenantId) {
    const executions = getIntegrationExecutionsByTenant(tenantId);
    const now = new Date();
    const lookbackCutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000); // 90 days

    const recentExecutions = executions.filter(e => {
      const startedAt = e.startedAt ? new Date(e.startedAt) : null;
      return startedAt && startedAt >= lookbackCutoff;
    });

    const recommendations = [];

    if (recentExecutions.length < 10) {
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'data',
        message: 'Insufficient data for predictive analysis',
        detail: 'Only ' + recentExecutions.length + ' executions found in the last 90 days. More data needed for reliable predictions.',
        suggestion: 'Allow more integration executions to occur, or integrate additional systems to generate more data.',
        explainable: true,
        tenantSpecific: true
      });
      return recommendations;
    }

    // Analyze failure trends over time
    const executionsByWeek = {};
    recentExecutions.forEach(e => {
      const startedAt = e.startedAt ? new Date(e.startedAt) : now;
      const weekKey = 'W' + Math.floor((startedAt.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
      if (!executionsByWeek[weekKey]) executionsByWeek[weekKey] = { total: 0, failed: 0 };
      executionsByWeek[weekKey].total++;
      if (e.status === 'failed') executionsByWeek[weekKey].failed++;
    });

    // Sort weeks chronologically
    const sortedWeeks = Object.keys(executionsByWeek).sort();

    // Calculate failure trend
    if (sortedWeeks.length >= 2) {
      const firstWeek = executionsByWeek[sortedWeeks[0]];
      const lastWeek = executionsByWeek[sortedWeeks[sortedWeeks.length - 1]];

      const firstWeekRate = firstWeek.total > 0 ? (firstWeek.failed / firstWeek.total) * 100 : 0;
      const lastWeekRate = lastWeek.total > 0 ? (lastWeek.failed / lastWeek.total) * 100 : 0;

      const trendChange = lastWeekRate - firstWeekRate;

      if (Math.abs(trendChange) >= 10) {
        recommendations.push({
          type: trendChange > 0 ? 'warning' : 'info',
          priority: Math.abs(trendChange) > 25 ? 'high' : 'medium',
          category: 'failure_trend',
          message: 'Failure rate trend detection',
          detail: 'Failure rate ' + (trendChange > 0 ? 'increasing' : 'decreasing') + ' by ' + Math.abs(trendChange).toFixed(1) + '% over the analysis period',
          suggestion: trendChange > 0
            ? 'Investigate root cause of increasing failure rate. Review recent connector changes, API changes, or network issues.'
            : 'Continuing improvement trajectory. Maintain current practices.',
          explainable: true,
          tenantSpecific: true,
          trendChange: trendChange.toFixed(1),
          weeksAnalyzed: sortedWeeks.length,
          firstWeekFailureRate: firstWeekRate.toFixed(1),
          lastWeekFailureRate: lastWeekRate.toFixed(1)
        });
      }
    }

    // Identify operations with degradation (increasing failure rate per operation)
    const operationTrends = {};
    recentExecutions.forEach(e => {
      const op = e.operation || 'unknown';
      if (!operationTrends[op]) operationTrends[op] = { total: 0, failed: 0, weeks: {} };
      
      const startedAt = e.startedAt ? new Date(e.startedAt) : now;
      const weekKey = 'W' + Math.floor((startedAt.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
      operationTrends[op].total++;
      if (e.status === 'failed') operationTrends[op].failed++;
      operationTrends[op].weeks[weekKey] = (operationTrends[op].weeks[weekKey] || 0) + 1;
    });

    // Find operations with deteriorating failure rates
    const deterioratingOps = [];
    for (const [op, data] of Object.entries(operationTrends)) {
      if (data.total < 5) continue;
      
      const weeks = Object.keys(data.weeks).sort();
      if (weeks.length < 2) continue;
      
      const firstWeekKey = weeks[0];
      const lastWeekKey = weeks[weeks.length - 1];
      
      const firstWeekData = data.weeks[firstWeekKey];
      const lastWeekData = data.weeks[lastWeekKey];
      
      const firstRate = firstWeekData > 0 ? (data.failed / data.total) : 0; // simplified
      const lastRate = lastWeekData > 0 ? (data.failed / data.total) : 0;
      
      // Simple check: if failure count increased significantly
      if (lastWeekData && firstWeekData && lastWeekData > firstWeekData * 1.5) {
        deterioratingOps.push({
          operation: op,
          total: data.total,
          failureAcceleration: 'increasing'
        });
      }
    }

    if (deterioratingOps.length > 0) {
      recommendations.push({
        type: 'warning',
        priority: 'high',
        category: 'failure_prediction',
        message: 'Predicted failure patterns',
        detail: deterioratingOps.length + ' operation(s) showing increasing failure trends',
        suggestion: 'Review recent changes to connectors, APIs, or infrastructure for these operations. Consider proactive maintenance.',
        explainable: true,
        tenantSpecific: true,
        deterioratingOperations: deterioratingOps.slice(0, 5).map(op => ({
          operation: op.operation,
          total: op.total
        }))
      });
    }

    return recommendations;
  }

  /**
   * Identify repetitive manual processes that could be automated
   * @param {string} tenantId - Tenant identifier
   * @returns {Array} Automation opportunities
   */
  identifyAutomationOpportunities(tenantId) {
    const executions = getIntegrationExecutionsByTenant(tenantId);
    const now = new Date();
    const lookbackCutoff = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000); // 60 days

    const recentExecutions = executions.filter(e => {
      const startedAt = e.startedAt ? new Date(e.startedAt) : null;
      return startedAt && startedAt >= lookbackCutoff;
    });

    const recommendations = [];

    if (recentExecutions.length < 5) {
      recommendations.push({
        type: 'info',
        priority: 'low',
        category: 'data',
        message: 'Insufficient data for automation analysis',
        detail: 'Only ' + recentExecutions.length + ' executions found in the last 60 days.',
        suggestion: 'Allow more integration executions to occur before analyzing automation opportunities.',
        explainable: true,
        tenantSpecific: true
      });
      return recommendations;
    }

    // 1. Identify operations that run manually/regularly without automation
    const operationFrequency = {};
    recentExecutions.forEach(e => {
      const op = e.operation || 'unknown';
      operationFrequency[op] = (operationFrequency[op] || 0) + 1;
    });

    const frequentOps = Object.entries(operationFrequency)
      .filter(([_, count]) => count >= 3)
      .sort((a, b) => b[1] - a[1]);

    if (frequentOps.length > 0) {
      recommendations.push({
        type: 'info',
        priority: 'medium',
        category: 'automation',
        message: 'Automation opportunity identification',
        detail: frequentOps.length + ' frequently executed operation pattern(s) identified',
        suggestion: 'These regularly occurring operations are candidates for workflow automation. Map the steps and evaluate automation feasibility.',
        explainable: true,
        tenantSpecific: true,
        frequentOperations: frequentOps.slice(0, 10).map(([op, count]) => ({ operation: op, frequency: count }))
      });
    }

    // 2. Identify operations that span multiple days (suggesting manual weekly/monthly processes)
    const dayCounts = {};
    recentExecutions.forEach(e => {
      if (e.startedAt) {
        const day = new Date(e.startedAt).toISOString().split('T')[0];
        dayCounts[day] = (dayCounts[day] || 0) + 1;
      }
    });

    const multiDayOps = {};
    recentExecutions.forEach(e => {
      const op = e.operation || 'unknown';
      if (!multiDayOps[op]) multiDayOps[op] = new Set();
      if (e.startedAt) multiDayOps[op].add(new Date(e.startedAt).toISOString().split('T')[0]);
    });

    const multiDayOperationCount = Object.entries(multiDayOps)
      .filter(([op, days]) => days.size >= 3)
      .sort((a, b) => b[1].size - a[1].size);

    if (multiDayOperationCount.length > 0) {
      recommendations.push({
        type: 'info',
        priority: 'medium',
        category: 'process',
        message: 'Recurring process identification',
        detail: multiDayOperationCount.length + ' operation pattern(s) span multiple days, suggesting manual periodic processes',
        suggestion: 'These multi-day pattern operations are candidates for scheduled workflows. Document the process and create automated workflows with appropriate frequency.',
        explainable: true,
        tenantSpecific: true,
        multiDayOperations: multiDayOperationCount.slice(0, 5).map(([op, days]) => ({
          operation: op,
          daysSpanned: days.size
        }))
      });
    }

    // 3. Identify operations with high manual intervention signals
    const errorProneOps = Object.entries(frequentOps).filter(([_, count]) => {
      // Operations that also have errors
      const errorCount = recentExecutions.filter(e => e.operation === _ && e.status === 'failed').length;
      return errorCount > 0;
    });

    if (errorProneOps.length > 0) {
      recommendations.push({
        type: 'warning',
        priority: 'high',
        category: 'manual_intervention',
        message: 'High manual intervention detection',
        detail: errorProneOps.length + ' operation(s) show error patterns suggesting need for automated error handling',
        suggestion: 'These operations frequently require manual intervention. Create error-handling workflows with automatic retry, fallback, and alerting.',
        explainable: true,
        tenantSpecific: true,
        errorProneOperations: errorProneOps.slice(0, 5).map(([op, count]) => ({
          operation: op,
          frequency: count,
          errorRate: recentExecutions.filter(e => e.operation === op && e.status === 'failed').length / count
        }))
      });
    }

    recommendations.sort((a, b) => {
      const po = { high: 0, medium: 1, low: 2 };
      return po[b.priority] - po[a.priority];
    });

    return recommendations;
  }
}