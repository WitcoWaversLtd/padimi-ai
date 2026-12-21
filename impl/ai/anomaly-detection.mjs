import { getIntegrationExecutionsByTenant } from "../integration/integration-framework.mjs";

const parseConfig = function(config) {
  if (config == null) return {};
  if (typeof config === "object") return config;
  if (typeof config === "string") return JSON.parse(config);
  return {};
};

var ANOMALY_TYPE = {
  FAILURE_SPIKE: "failure_spike",
  REPEATED_FAILURE: "repeated_failure",
  PERFORMANCE_DEGRADATION: "performance_degradation",
  ABNORMAL_EXECUTION_PATTERN: "abnormal_execution_pattern",
  SUCCESS_RATE_DROP: "success_rate_drop",
  OUTLIER_EXECUTION: "outlier_execution",
  RECOVERY_ANOMALY: "recovery_anomaly"
};

var ANOMALY_SEVERITY = {
  INFO: "info",
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  CRITICAL: "critical"
};

export class AnomalyDetection {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.anomalyHistory = new Map();
  }

  detectFailureSpike(tenantId, windowDays, baselineDays, threshold) {
    var executions = getIntegrationExecutionsByTenant(tenantId);
    var now = new Date();
    var windowCutoff = new Date(now.getTime() - windowDays * 86400000);
    var baselineCutoff = new Date(now.getTime() - baselineDays * 86400000);

    var windowExecutions = executions.filter(function(e) {
      var startedAt = e.startedAt ? new Date(e.startedAt) : null;
      return startedAt && startedAt >= windowCutoff;
    });

    var baselineExecutions = executions.filter(function(e) {
      var startedAt = e.startedAt ? new Date(e.startedAt) : null;
      return startedAt && startedAt >= baselineCutoff;
    });

    if (windowExecutions.length < 3 || baselineExecutions.length < 3) {
      return { detected: false, reason: "insufficient_data", windowCount: windowExecutions.length, baselineCount: baselineExecutions.length };
    }

    var windowFailed = 0;
    var baselineFailed = 0;

    for (var i = 0; i < windowExecutions.length; i++) {
      if (windowExecutions[i].status === "failed") windowFailed++;
    }
    for (var i = 0; i < baselineExecutions.length; i++) {
      if (baselineExecutions[i].status === "failed") baselineFailed++;
    }

    var windowRate = (windowFailed / windowExecutions.length) * 100;
    var baselineRate = (baselineFailed / baselineExecutions.length) * 100;

    if (baselineRate > 0 && windowRate >= baselineRate + threshold) {
      var severity;
      if (windowRate > 50) severity = "critical";
      else if (windowRate > 25) severity = "high";
      else if (windowRate > 10) severity = "medium";
      else severity = "low";

      var anomaly = {
        id: "anomaly-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9),
        type: "failure_spike",
        severity: severity,
        title: "Failure rate spike detected",
        description:
          "Failure rate increased from " +
          baselineRate.toFixed(1) +
          "% to " +
          windowRate.toFixed(1) +
          "% over the last " +
          windowDays +
          " days (baseline: " +
          baselineDays + " days)",
        metric: "failure_rate",
        baselineRate: baselineRate.toFixed(1),
        currentRate: windowRate.toFixed(1),
        change: (windowRate - baselineRate).toFixed(1),
        windowExecutions: windowExecutions.length,
        baselineExecutions: baselineExecutions.length,
        windowFailed: windowFailed,
        baselineFailed: baselineFailed,
        detectedAt: new Date().toISOString(),
        tenantId: tenantId,
        auditTrail: {
          detectedBy: "AnomalyDetection.detectFailureSpike",
          windowDays: windowDays,
          baselineDays: baselineDays,
          threshold: threshold
        }
      };

      this._recordAnomaly(tenantId, anomaly);
      return { detected: true, anomaly: anomaly };
    }

    return { detected: false, reason: "no_spike_detected", baselineRate: baselineRate.toFixed(1), currentRate: windowRate.toFixed(1) };
  }

  detectRepeatedFailures(tenantId, minFailures, windowDays) {
    var executions = getIntegrationExecutionsByTenant(tenantId);
    var now = new Date();
    var cutoff = new Date(now.getTime() - windowDays * 86400000);

    var recentExecutions = executions.filter(function(e) {
      var startedAt = e.startedAt ? new Date(e.startedAt) : null;
      return startedAt && startedAt >= cutoff;
    });

    if (recentExecutions.length < minFailures) {
      return { detected: false, reason: "insufficient_data", total: recentExecutions.length };
    }

    var operationFailures = {};

    for (var i = 0; i < recentExecutions.length; i++) {
      var op = recentExecutions[i].operation || "unknown";
      if (!operationFailures[op]) operationFailures[op] = [];
      if (recentExecutions[i].status === "failed") operationFailures[op].push(recentExecutions[i]);
    }

    var detected = [];

    for (var op in operationFailures) {
      if (operationFailures.hasOwnProperty(op)) {
        var failures = operationFailures[op];
        if (failures.length >= minFailures) {
          var sortedFailures = failures.sort(function(a, b) {
            var aTime = a.startedAt ? new Date(a.startedAt).getTime() : 0;
            var bTime = b.startedAt ? new Date(b.startedAt).getTime() : 0;
            return aTime - bTime;
          });

          var streak = 1;
          var maxStreak = 1;
          for (var j = 1; j < sortedFailures.length; j++) {
            var prevTime = sortedFailures[j - 1].startedAt ? new Date(sortedFailures[j - 1].startedAt).getTime() : 0;
            var currTime = sortedFailures[j].startedAt ? new Date(sortedFailures[j].startedAt).getTime() : 0;
            if (currTime - prevTime < 86400000) {
              streak++;
              maxStreak = Math.max(maxStreak, streak);
            } else {
              streak = 1;
            }
          }

          if (maxStreak >= minFailures) {
            var failureRate = (failures.length / 100) * 100;
            var severity;
            if (maxStreak >= 5) severity = "high";
            else if (maxStreak >= 3) severity = "medium";
            else severity = "low";

            detected.push({
              id: "anomaly-" + Date.now() + "-" + op + "-" + Math.random().toString(36).slice(2, 9),
              type: "repeated_failure",
              severity: severity,
              title: "Repeated failures detected",
              description:
                "Operation \"" + op + "\" has " + failures.length + " failure(s) in the last " + windowDays + " days",
              metric: "failure_count",
              operation: op,
              failureCount: failures.length,
              totalExecutions: 100,
              failureRate: failureRate.toFixed(1) + "%",
              maxConsecutiveStreak: maxStreak,
              detectedAt: new Date().toISOString(),
              tenantId: tenantId,
              auditTrail: {
                detectedBy: "AnomalyDetection.detectRepeatedFailures",
                windowDays: windowDays,
                minFailures: minFailures
              }
            });
          }
        }
      }
    }

    return { detected: detected.length > 0, anomalies: detected };
  }

  getAnomalyHistory(tenantId) {
    return this.anomalyHistory.get(tenantId) || [];
  }

  clearAnomalyHistory(tenantId) {
    this.anomalyHistory.delete(tenantId);
    this.dashboard.audit("anomaly_history_cleared", { tenantId });
  }
}
