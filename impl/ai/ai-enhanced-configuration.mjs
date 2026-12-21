// AI-Enhanced Integration Configuration Module for Padi Mi
// Provides AI-assisted connector configuration, schema discovery, field mapping
// and validation while respecting tenant boundaries and never hard-coding
// business-specific capabilities.

import { getConnector, getConnectorsByTenant, getAllConnectors, setConnectorStatus } from '../integration/integration-framework.mjs';

const parseConfig = (config) => {
  if (config == null) return {};
  if (typeof config === 'object') return config;
  if (typeof config === 'string') return JSON.parse(config);
  return {};
};

const parseAuthConfig = (authConfig) => {
  if (authConfig == null) return {};
  if (typeof authConfig === 'object') return authConfig;
  if (typeof authConfig === 'string') return JSON.parse(authConfig);
  return {};
};

/**
 * Business type mapping - maps industry verticals to suggested connector types
 * This is RECOMMENDATION-ONLY and never enforced. Each organization can override.
 */
const BUSINESS_TYPE_RECOMMENDATIONS = {
  // Retail/e-commerce
  retail: ['rest', 'graphql', 'ftp'],
  // Financial services
  financial: ['rest', 'graphql'],
  // Healthcare
  healthcare: ['rest'],
  // Manufacturing
  manufacturing: ['rest', 'ftp', 'smtp'],
  // Technology/SAAS
  saas: ['rest', 'graphql', 'webhook'],
  // Logistics
  logistics: ['rest', 'ftp'],
  // General purpose - no specific recommendations
  general: ['rest']
};

/**
 * AI-Enhanced Integration Configuration Service
 * Provides recommendations and validation for connector configurations
 * without making assumptions about specific business domains.
 */
export class AIEnhancedConfiguration {
  constructor(dashboard) {
    this.dashboard = dashboard;
  }

  /**
   * Get connector recommendations based on business type
   * Returns provider-agnostic suggestions only - no hard-coded business logic
   * @param {string} businessType - Industry vertical (e.g., 'retail', 'financial', 'general')
   * @param {string} tenantId - Tenant identifier for scoping
   * @returns {Array} Recommended connector types (rest, graphql, etc.)
   */
  getConnectorRecommendations(businessType = 'general', tenantId = null) {
    // Input validation - only accept known business types
    const knownTypes = ['retail', 'financial', 'healthcare', 'manufacturing', 'saas', 'logistics', 'general'];
    const normalizedType = knownTypes.includes(businessType.toLowerCase()) ? businessType.toLowerCase() : 'general';

    // Get tenant-scoped connectors to make recommendations based on actual available connectors
    const tenantConnectors = tenantId ? getConnectorsByTenant(tenantId) : getAllConnectors();

    // Build recommendation based on business type + available connectors
    const baseRecommendations = BUSINESS_TYPE_RECOMMENDATIONS[normalizedType] || BUSINESS_TYPE_RECOMMENDATIONS.general;

    // Filter recommendations to only include connector types that exist for this tenant
    // (never expose connectors from other tenants)
    const filteredRecommendations = baseRecommendations.filter(type => {
      // Check if tenant has any connector of this type
      if (!tenantId || tenantConnectors.length === 0) return true;
      return tenantConnectors.some(c => c.type === type);
    });

    // If no tenants have matching connectors, still return recommendations
    // but mark them as needing connector setup
    if (tenantId && filteredRecommendations.length === 0 && tenantConnectors.length > 0) {
      // Return all available connector types for this tenant
      return tenantConnectors.map(c => c.type).filter((type, index, array) => array.indexOf(type) === index);
    }

    return filteredRecommendations;
  }

  /**
   * Validate a connector configuration
   * Provides intelligent error explanations and suggested corrections
   * @param {string} connectorId - Connector ID
   * @param {Object} config - Connector configuration (JavaScript object)
   * @param {Object} authConfig - Authentication configuration (JavaScript object)
   * @param {string} tenantId - Tenant identifier
   * @returns {Object} Validation result with errors, warnings, and suggestions
   */
  validateConnectorConfiguration(connectorId, config, authConfig, tenantId) {
    const errors = [];
    const warnings = [];
    const suggestions = [];

    // Retrieve the connector definition
    const connector = getConnector(connectorId);
    if (!connector) {
      errors.push('Connector not found: ' + connectorId);
      return { errors, warnings, suggestions };
    }

    const configuration = parseConfig(config);
    const authentication = parseAuthConfig(authConfig);

    // 1. Check required configuration fields based on connector type
    if (connector.type === 'rest') {
      if (!configuration.endpoint) {
        errors.push('REST connector missing required field: endpoint');
        suggestions.push('Provide the API endpoint URL');
      }
      if (!configuration.method) {
        warnings.push('REST connector missing recommended field: method');
        suggestions.push('Specify HTTP method (GET, POST, PUT, DELETE, etc.)');
      }
    }

    // 2. Check authentication configuration
    if (connector.auth_configuration && Object.keys(authentication).length === 0) {
      warnings.push('Connector requires authentication but no auth configuration provided');
      suggestions.push('Configure API key, OAuth, or other authentication method');
    }

    // 3. Validate endpoint URL format (basic check)
    if (configuration.endpoint) {
      try {
        new URL(configuration.endpoint);
      } catch (e) {
        errors.push('Invalid endpoint URL format');
        suggestions.push('Provide a valid URL starting with http:// or https://');
      }
    }

    // 4. Check for common anti-patterns
    if (configuration && configuration.headers) {
      const headerKeys = Object.keys(configuration.headers).map(k => k.toLowerCase());
      if (headerKeys.includes('authorization') && configuration.auth_configuration) {
        warnings.push('Both headers.auth and connector auth_configuration present - may cause conflicts');
      }
    }

    // 5. Tenant scoping validation
    if (connector.tenantId && connector.tenantId !== tenantId) {
      errors.push('Connector tenantId mismatch: connector belongs to ' + connector.tenantId + ', but operation is for ' + tenantId);
    }

    // Return validation result
    return { errors, warnings, suggestions };
  }

  /**
   * Generate intelligent error explanations for failed connector executions
   * @param {string} connectorId - Connector ID
   * @param {string} error - Error message from execution
   * @param {Object} inputData - The input data that was sent (JavaScript object)
   * @param {Object} outputData - The output data received (if any, JavaScript object)
   * @returns {Object} Enhanced error explanation
   */
  generateErrorExplanation(connectorId, error, inputData, outputData) {
    const explanations = [];

    // Retrieve connector definition
    const connector = getConnector(connectorId);
    if (!connector) {
      return { primaryError: error, explanations: ['Connector not found'] };
    }

    const configuration = parseConfig(connector.configuration);
    const connectorType = connector.type;

    // Type-specific error explanations
    if (connectorType === 'rest') {
      // HTTP-related errors
      if (error.includes('404') || error.includes('Not Found')) {
        explanations.push({
          category: 'endpoint',
          message: 'The API endpoint returned 404 Not Found. Check the URL path and ensure the resource exists.',
          suggestion: 'Verify the endpoint URL and resource path. Common causes: typos in path, resource moved to different endpoint, or incorrect ID.'
        });
      }
      if (error.includes('401') || error.includes('403') || error.includes('Unauthorized') || error.includes('Forbidden')) {
        explanations.push({
          category: 'authentication',
          message: 'The API request was rejected due to authentication/authorization issues.',
          suggestion: 'Verify API keys, tokens, or credentials are correctly configured. Check permission scopes for the API.'
        });
      }
      if (error.includes('429') || error.includes('Too Many Requests')) {
        explanations.push({
          category: 'rate-limiting',
          message: 'The API rate limit has been exceeded.',
          suggestion: 'Implement exponential backoff retry strategy. Consider reducing request frequency or contacting the API provider for higher limits.'
        });
      }
      if (error.includes('500') || error.includes('502') || error.includes('503') || error.includes('504')) {
        explanations.push({
          category: 'server',
          message: 'The API server returned an error (5xx).',
          suggestion: 'This is a server-side issue. Retry with exponential backoff. Check the API status page or provider dashboard.'
        });
      }
      if (error.includes('timeout') || error.includes('ETIMEDOUT') || error.includes('ECONNREFUSED')) {
        explanations.push({
          category: 'connectivity',
          message: 'Network connectivity issue or request timeout.',
          suggestion: 'Check network connectivity, firewall rules, and DNS resolution. Verify the API endpoint is reachable.'
        });
      }
      // Generic REST error fallback
      if (explanations.length === 0) {
        explanations.push({
          category: 'general',
          message: 'REST API request failed.',
          suggestion: 'Review the API documentation, check configuration, and verify network connectivity.'
        });
      }
    }

    // Include the actual error and input/output for context
    return {
      primaryError: error,
      connectorType,
      explanations,
      inputDataSnippet: inputData ? Object.keys(inputData).slice(0, 3).join(', ') : 'none',
      hasOutputData: outputData !== null && outputData !== undefined
    };
  }

  /**
   * Suggest configuration corrections based on execution history and patterns
   * @param {string} connectorId - Connector ID
   * @param {Array} executionHistory - Array of execution results (success/failure JavaScript objects)
   * @returns {Array} Suggested configuration corrections
   */
  suggestConfigurationCorrections(connectorId, executionHistory = []) {
    const suggestions = [];

    const connector = getConnector(connectorId);
    if (!connector) return suggestions;

    const configuration = parseConfig(connector.configuration);
    const recentFailures = executionHistory.filter(e => e.status === 'failed').length;

    if (recentFailures > 0) {
      // Pattern-based suggestions
      const failureReasons = executionHistory.filter(e => e.status === 'failed')
        .map(e => e.error || '')
        .join('; ');

      if (recentFailures >= 3) {
        suggestions.push({
          priority: 'high',
          category: 'stability',
          message: 'Multiple consecutive failures detected',
          detail: 'This connector has failed ' + recentFailures + ' times recently.',
          suggestion: 'Review configuration for stability issues. Consider adding retry logic, checking network connectivity, or verifying API status.'
        });
      }

      if (failureReasons.includes('404') || failureReasons.includes('401') || failureReasons.includes('500')) {
        suggestions.push({
          priority: 'high',
          category: 'configuration',
          message: 'Repeated API errors suggest configuration issues',
          detail: 'Connector is returning consistent error codes.',
          suggestion: 'Validate endpoint URL, authentication credentials, and required parameters. Review API documentation for required fields.'
        });
      }

      if (failureReasons.includes('timeout') || failureReasons.includes('ECONNREFUSED')) {
        suggestions.push({
          priority: 'medium',
          category: 'connectivity',
          message: 'Network connectivity issues detected',
          detail: 'Connector is experiencing timeouts or connection refused errors.',
          suggestion: 'Check firewall rules, network connectivity, and API endpoint availability. Consider increasing timeout settings.'
        });
      }
    }

    // If no recent failures but connector hasn't been configured optimally
    if (recentFailures === 0 && configuration.endpoint) {
      suggestions.push({
        priority: 'low',
        category: 'optimization',
        message: 'Connector is configured but hasn\' been executed recently',
        detail: 'Consider testing the connection and reviewing performance.',
        suggestion: 'Run a test execution to verify the connection and document the response format.'
      });
    }

    return suggestions;
  }

  /**
   * Generate field mapping suggestions based on connector type and configuration
   * @param {string} connectorId - Connector ID
   * @param {string} operation - Operation name
   * @returns {Array} Field mapping suggestions
   */
  suggestFieldMappings(connectorId, operation) {
    const suggestions = [];

    const connector = getConnector(connectorId);
    if (!connector) return suggestions;

    const configuration = parseConfig(connector.configuration);
    const connectorType = connector.type;

    // Basic field mapping suggestions based on connector type
    if (connectorType === 'rest') {
      if (operation === 'create' || operation === 'post') {
        suggestions.push({
          category: 'request_body',
          message: 'Consider mapping common create fields',
          suggestion: 'Map typical create/update fields: name, description, status, metadata, timestamps. Ensure required fields per API spec are included.'
        });
      }
      if (operation === 'read' || operation === 'get') {
        suggestions.push({
          category: 'query_parameters',
          message: 'Consider mapping common read/filter fields',
          suggestion: 'Map common filter parameters: id, name, status, created_after, created_before, page, per_page. Consult API documentation for available filters.'
        });
      }
      if (operation === 'update' || operation === 'put') {
        suggestions.push({
          category: 'request_body',
          message: 'Consider mapping update fields with version tracking',
          suggestion: 'Include version/etag fields for conflict detection. Map only fields being updated to avoid unintentional overwrites.'
        });
      }
    }

    return suggestions;
  }

  /**
   * Check if a connector configuration appears complete and ready for use
   * @param {string} connectorId - Connector ID
   * @param {Object} config - Connector configuration (JavaScript object)
   * @param {Object} authConfig - Authentication configuration (JavaScript object)
   * @returns {Object} Readiness assessment
   */
  assessConnectorReadiness(connectorId, config, authConfig) {
    const connector = getConnector(connectorId);
    if (!connector) {
      return { ready: false, score: 0, total: 1, issues: ['Connector not found'] };
    }

    const configuration = parseConfig(config);
    const authentication = parseAuthConfig(authConfig);
    let score = 0;
    const total = 4; // endpoint, method, auth, description
    const issues = [];

    // Check endpoint (most important)
    if (configuration.endpoint) {
      score++;
    } else {
      issues.push('Missing endpoint URL');
    }

    // Check method (important for REST)
    if (connector.type === 'rest' && configuration.method) {
      score++;
    } else if (connector.type !== 'rest') {
      // For non-REST connectors, method may not apply
      score++;
    }

    // Check authentication
    if (connector.auth_configuration && Object.keys(authentication).length > 0) {
      score++;
    } else if (!connector.auth_configuration && Object.keys(authentication).length === 0 && connector.type === 'rest') {
      issues.push('REST connector without authentication configuration');
    } else {
      score++; // No auth needed or already configured
    }

    // Check description
    if (connector.description) {
      score++;
    } else {
      issues.push('Missing connector description');
    }

    const ready = score === total;
    return { ready, score, total, issues, classification: ready ? 'ready' : 'needs_review' };
  }
}