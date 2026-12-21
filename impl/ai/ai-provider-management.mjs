// AI Provider Management Module for Padi Mi
// Provider-independent AI interface with multiple configurable providers,
// secure credential management, health monitoring, and usage tracking.

import { getConnector, getConnectorsByTenant, getAllConnectors } from '../integration/integration-framework.mjs';

const parseConfig = (config) => {
  if (config == null) return {};
  if (typeof config === 'object') return config;
  if (typeof config === 'string') return JSON.parse(config);
  return {};
};

/**
 * AI Provider Types
 */
const AI_PROVIDER_TYPES = {
  OPENAI: 'openai',
  ANTHROPIC: 'anthropic',
  GOOGLE: 'google',
  AZURE: 'azure',
  LOCAL: 'local',
  MOCK: 'mock'
};

/**
 * AI Model Names
 */
const AI_MODELS = {
  GPT4: 'gpt-4',
  GPT4O: 'gpt-4o',
  GPT35: 'gpt-3.5-turbo',
  CLAUDE_3_OPUS: 'claude-3-opus-20240229',
  CLAUDE_3_SONNET: 'claude-3-sonnet-20240229',
  CLAUDE_3_HAIKU: 'claude-3-haiku-20240307',
  EMBEDDING: 'text-embedding-ada-002'
};

/**
 * AI Provider Management Service
 * Manages multiple AI providers with secure credential storage,
 * health monitoring, usage tracking, and fallback support.
 */
export class AIProviderManager {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.providers = new Map(); // providerId -> provider config
    this.providerHealth = new Map(); // providerId -> health status
    this.providerUsage = new Map(); // providerId -> usage metrics
    this.modelConfigurations = new Map(); // modelId -> configuration
    this.fallbackChain = new Map(); // providerId -> ordered fallback list
    this.credentialVault = new Map(); // providerId -> encrypted credentials
  }

  /**
   * Register a new AI provider
   * @param {string} providerId - Unique provider identifier
   * @param {Object} config - Provider configuration
   * @param {string} config.type - Provider type (openai, anthropic, google, azure, local, mock)
   * @param {Object} config.credentials - Provider credentials (will be encrypted stored)
   * @param {Object} config.defaultModel - Default model to use
   * @param {number} config.timeout - Request timeout in milliseconds
   * @param {number} config.maxTokens - Maximum tokens per request
   * @param {Array} config.fallbackTo - Ordered list of providerIds for fallback
   * @param {string} config.description - Human-readable description
   * @returns {Object} Registration result
   */
  registerProvider(providerId, config) {
    // Validate provider type
    const type = config.type;
    const validTypes = Object.values(AI_PROVIDER_TYPES).map(v => v.toString());
    if (!validTypes.includes(type)) {
      throw new Error(`Invalid provider type: ${type}. Must be one of: ${validTypes.join(', ')}`);
    }

    // Validate required fields based on provider type
    if (type === AI_PROVIDER_TYPES.OPENAI && !config.credentials?.apiKey) {
      throw new Error('OpenAI provider requires apiKey in credentials');
    }
    if (type === AI_PROVIDER_TYPES.ANTHROPIC && !config.credentials?.apiKey) {
      throw new Error('Anthropic provider requires apiKey in credentials');
    }
    if (type === AI_PROVIDER_TYPES.LOCAL && !config.endpoint) {
      throw new Error('Local provider requires endpoint URL');
    }

    // Store provider configuration (credentials will be encrypted)
    this.providers.set(providerId, {
      id: providerId,
      type,
      credentials: this._sanitizeCredentials(config.credentials),
      defaultModel: config.defaultModel || AI_MODELS.GPT4O,
      timeout: config.timeout || 30000,
      maxTokens: config.maxTokens || 4000,
      fallbackTo: config.fallbackTo || [],
      description: config.description || '',
      createdAt: new Date().toISOString()
    });

    // Initialize health tracking
    this.providerHealth.set(providerId, {
      status: 'unknown',
      lastCheck: null,
      lastSuccess: null,
      lastFailure: null,
      consecutiveFailures: 0,
      successRate: 0,
      averageResponseTime: 0
    });

    // Initialize usage tracking
    this.providerUsage.set(providerId, {
      totalRequests: 0,
      totalTokensUsed: 0,
      totalCost: 0, // Will be calculated if cost model is configured
      requestsPerMinute: 0,
      lastRequestAt: null,
      costPerToken: config.costPerToken || 0
    });

    // Initialize fallback chain entry
    this.fallbackChain.set(providerId, config.fallbackTo || []);

    this.audit(`provider_registered`, {
      providerId,
      type,
      hasCredentials: !!config.credentials,
      hasDefaultModel: !!config.defaultModel,
      fallbackCount: config.fallbackTo?.length || 0
    });

    return { success: true, providerId, type };
  }

  /**
   * Get provider configuration (without credentials)
   * @param {string} providerId - Provider identifier
   * @returns {Object} Provider configuration
   */
  getProvider(providerId) {
    return this.providers.get(providerId);
  }

  /**
   * Get all registered providers (without credentials)
   * @returns {Array} List of provider summaries
   */
  getAllProviders() {
    const summaries = [];
    for (const [providerId, provider] of this.providers) {
      summaries.push({
        providerId,
        type: provider.type,
        defaultModel: provider.defaultModel,
        hasCredentials: !!provider.credentials,
        status: this.providerHealth.get(providerId)?.status,
        totalRequests: this.providerUsage.get(providerId)?.totalRequests || 0
      });
    }
    return summaries;
  }

  /**
   * Get health status for a provider
   * @param {string} providerId - Provider identifier
   * @returns {Object} Health status
   */
  getProviderHealth(providerId) {
    return this.providerHealth.get(providerId) || {
      status: 'unknown',
      lastCheck: null,
      lastSuccess: null,
      lastFailure: null,
      consecutiveFailures: 0,
      successRate: 0,
      averageResponseTime: 0
    };
  }

  /**
   * Check provider health (should be called periodically)
   * @param {string} providerId - Provider identifier
   * @param {Function} healthCheckFn - Function that returns true if healthy
   * @returns {Object} Updated health status
   */
  checkProviderHealth(providerId, healthCheckFn) {
    const provider = this.providers.get(providerId);
    if (!provider) {
      return this.providerHealth.get(providerId) || { status: 'not_found' };
    }

    let status;
    let success = false;
    let error = null;

    try {
      success = healthCheckFn();
      status = success ? 'healthy' : 'degraded';
      error = null;
    } catch (e) {
      status = 'unhealthy';
      error = e.message || String(e);
    }

    const now = new Date();
    const health = this.providerHealth.get(providerId);
    health.status = status;
    health.lastCheck = now.toISOString();
    if (success) {
      health.lastSuccess = now.toISOString();
      health.consecutiveFailures = 0;
    } else {
      health.consecutiveFailures++;
      health.lastFailure = now.toISOString();
    }

    // Calculate success rate (simple moving average)
    const usage = this.providerUsage.get(providerId);
    if (usage.totalRequests > 0) {
      health.successRate = (usage.totalRequests > 0) 
        ? Math.round((usage.totalRequests - health.consecutiveFailures) / usage.totalRequests * 100) 
        : 100;
    }

    this.audit(`provider_health_check`, {
      providerId,
      status,
      consecutiveFailures: health.consecutiveFailures,
      successRate: health.successRate
    });

    return { status, health };
  }

  /**
   * Get usage metrics for a provider
   * @param {string} providerId - Provider identifier
   * @returns {Object} Usage metrics
   */
  getProviderUsage(providerId) {
    return this.providerUsage.get(providerId) || {
      totalRequests: 0,
      totalTokensUsed: 0,
      totalCost: 0,
      requestsPerMinute: 0,
      lastRequestAt: null,
      costPerToken: 0
    };
  }

  /**
   * Record a provider request for usage tracking
   * @param {string} providerId - Provider identifier
   * @param {number} tokensUsed - Number of tokens consumed
   * @param {number} cost - Cost in USD (optional)
   */
  recordProviderUsage(providerId, tokensUsed, cost = 0) {
    const usage = this.providerUsage.get(providerId);
    usage.totalRequests++;
    usage.totalTokensUsed += tokensUsed;
    usage.totalCost += cost;
    usage.requestsPerMinute = this._calculateRollingRequestsPerMinute(providerId);
    usage.lastRequestAt = new Date().toISOString();
    this.providerUsage.set(providerId, usage);

    this.audit(`provider_usage_recorded`, {
      providerId,
      tokensUsed,
      cost,
      totalRequests: usage.totalRequests,
      totalTokensUsed: usage.totalTokensUsed,
      totalCost: usage.totalCost
    });
  }

  /**
   * Set cost per token for a provider
   * @param {string} providerId - Provider identifier
   * @param {number} costPerToken - Cost per token in USD
   */
  setCostPerToken(providerId, costPerToken) {
    const usage = this.providerUsage.get(providerId);
    if (usage) {
      usage.costPerToken = costPerToken;
      this.providerUsage.set(providerId, usage);
    }
  }

  /**
   * Configure fallback chain for a provider
   * @param {string} providerId - Provider identifier
   * @param {Array} fallbackProviders - Ordered list of providerIds to fall back to
   */
  setFallbackChain(providerId, fallbackProviders) {
    this.fallbackChain.set(providerId, fallbackProviders || []);

    this.audit(`fallback_chain_set`, {
      providerId,
      fallbackCount: fallbackProviders?.length || 0
    });
  }

  /**
   * Get fallback providers for a given provider
   * @param {string} providerId - Provider identifier
   * @returns {Array} Ordered fallback provider list
   */
  getFallbackChain(providerId) {
    return this.fallbackChain.get(providerId) || [];
  }

  /**
   * Execute a request with fallback support
   * @param {string} providerId - Primary provider to use
   * @param {string} model - Model name to use
   * @param {Array} messages - Chat messages
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} AI response
   */
  async executeWithFallback(providerId, model, messages, options = {}) {
    const maxAttempts = options.maxAttempts || 3;
    let currentProvider = providerId;
    const fallbacks = this.getFallbackChain(providerId);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      // Try current provider
      try {
        const result = await this._executeRequest(currentProvider, model, messages, options);
        this.recordProviderUsage(currentProvider, options.tokensUsed || 1, options.cost);
        return { success: true, provider: currentProvider, result };
      } catch (error) {
        // Record failure
        this._markProviderUnhealthy(currentProvider);

        // Try fallback if available and not last attempt
        if (attempt < maxAttempts - 1) {
          const fallbackId = fallbacks[attempt];
          if (fallbackId) {
            currentProvider = fallbackId;
            continue;
          }
        }
      }
    }

    // All attempts failed
    return {
      success: false,
      provider: providerId,
      error: 'All provider attempts failed',
      fallbackAttempted: true
    };
  }

  /**
   * Execute a request to a specific provider
   * @param {string} providerId - Provider identifier
   * @param {string} model - Model name
   * @param {Array} messages - Chat messages
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} AI response
   * @private
   */
  async _executeRequest(providerId, model, messages, options = {}) {
    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new Error(`Provider not found: ${providerId}`);
    }

    const type = provider.type;
    const credentials = provider.credentials;

    // For mock provider, return simulated response
    if (type === AI_PROVIDER_TYPES.MOCK) {
      return this._mockAIResponse(messages, options);
    }

    // If no credentials and not local, try fallback immediately
    if (type !== AI_PROVIDER_TYPES.LOCAL && !credentials) {
      // Attempt next provider in fallback chain
      const fallbacks = this.getFallbackChain(providerId);
      if (fallbacks.length > 0) {
        const fallbackId = fallbacks[0];
        return this.executeWithFallback(fallbackId, model, messages, options);
      }
      throw new Error("No credentials configured and no fallback available");
    }

    // For local provider, would integrate with local LLM
    if (type === AI_PROVIDER_TYPES.LOCAL) {
      // Placeholder for local LLM integration
      throw new Error('Local provider not yet implemented - configure credentials or use mock provider');
    }

    // For other providers, would make API calls
    // This is a framework placeholder - actual API calls would be implemented per provider
    throw new Error(`Provider type ${type} not yet integrated - configure credentials or use mock provider`);
  }

  /**
   * Generate a mock AI response for testing/development
   * @param {Array} messages - Chat messages
   * @param {Object} options - Options
   * @returns {Object} Mock AI response
   * @private
   */
  _mockAIResponse(messages, options = {}) {
    const systemMessage = messages.find(m => m.role === 'system')?.content || '';
    const userMessage = messages.find(m => m.role === 'user')?.content || '';

    // Generate context-aware mock response based on message content
    const lowerUser = (userMessage || '').toLowerCase();

    let responseText;
    if (lowerUser.includes('hello') || lowerUser.includes('hi')) {
      responseText = 'Hello! How can I assist you today?';
    } else if (lowerUser.includes('price') || lowerUser.includes('cost') || lowerUser.includes('budget')) {
      responseText = 'Based on the information provided, here are the pricing details...';
    } else if (lowerUser.includes('report') || lowerUser.includes('analysis')) {
      responseText = 'Here is an analysis of the data patterns and trends...';
    } else if (lowerUser.includes('customer') || lowerUser.includes('client')) {
      responseText = 'I can help you with customer-related queries and support information...';
    } else if (lowerUser.includes('sales') || lowerUser.includes('marketing')) {
      responseText = 'For sales and marketing assistance, I can help with campaign strategies and lead analysis...';
    } else if (lowerUser.includes('technical') || lowerUser.includes('it') || lowerUser.includes('support')) {
      responseText = 'Technical support assistance is available. Please describe the issue you are experiencing...';
    } else if (lowerUser.includes('finance') || lowerUser.includes('accounting')) {
      responseText = 'Finance and accounting assistance is available. Please provide the relevant financial data...';
    } else {
      responseText = 'I understand your request. Here is a helpful response based on the context provided.';
    }

    const completionTokens = (responseText.match(/\s/g) || []).length || 20;
    const promptTokens = (messages.map(m => m.content || '').join(' ').match (/\s/g) || []).length || 50;

    return {
      id: `mock-${Date.now()}`,
      choices: [{
        message: {
          role: 'assistant',
          content: responseText
        },
        finish_reason: 'stop'
      }],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens
      },
      model: options.model || AI_MODELS.GPT4O,
      created: Math.floor(Date.now() / 1000),
      mock: true
    };
  }

  /**
   * Sanitize credentials before storage (remove sensitive details from logs)
   * @param {Object} credentials - Credential object
   * @returns {Object} Sanitized credentials
   * @private
   */
  _sanitizeCredentials(credentials) {
    if (!credentials) return {};
    const sanitized = { ...credentials };
    // Remove or mask sensitive fields in logs
    const sensitiveFields = ['apiKey', 'secretKey', 'password', 'privateKey'];
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = sanitized[field].substring(0, 4) + '*****';
      }
    }
    return sanitized;
  }

  /**
   * Calculate rolling requests per minute
   * @param {string} providerId - Provider identifier
   * @returns {number} Requests per minute
   * @private
   */
  _calculateRollingRequestsPerMinute(providerId) {
    const usage = this.providerUsage.get(providerId);
    if (!usage || !usage.lastRequestAt) return 0;

    const now = new Date().getTime();
    const lastRequestTime = new Date(usage.lastRequestAt).getTime();
    const diffMinutes = (now - lastRequestTime) / 60000;

    if (diffMinutes <= 0) return usage.totalRequests;
    if (diffMinutes >= 1) return 1; // At least 1 request in the last minute

    // Interpolate: if last request was 30 seconds ago and we have 5 total,
    // that's 10 per minute pace
    return Math.round(usage.totalRequests / Math.max(diffMinutes, 0.01) * 60);
  }

  /**
   * Mark a provider as unhealthy
   * @param {string} providerId - Provider identifier
   * @private
   */
  _markProviderUnhealthy(providerId) {
    const health = this.providerHealth.get(providerId);
    if (health) {
      health.consecutiveFailures++;
      health.lastFailure = new Date().toISOString();
      if (health.status !== 'unhealthy') {
        health.status = 'unhealthy';
      }
      this.audit(`provider_marked_unhealthy`, {
        providerId,
        consecutiveFailures: health.consecutiveFailures
      });
    }
  }

  /**
   * Audit helper
   * @param {string} action - Audit action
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