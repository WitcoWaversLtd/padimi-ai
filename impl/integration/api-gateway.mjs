// API Gateway Module for Padi Mi
// Integration and API foundations

export class APIEndpoint {
  constructor(config = {}) {
    this.id = config.id || `api_${Date.now()}`;
    this.name = config.name || 'Unnamed API';
    this.type = config.type || 'rest';
    this.endpoint = config.endpoint || '';
    this.method = config.method || 'GET';
    this.auth = config.auth || {};
    this.rateLimit = config.rateLimit || { maxRequests: 100, windowMs: 60000 };
    this.tenantScoped = config.tenantScoped || true;
    this.status = 'registered';
    this.createdAt = new Date().toISOString();
    this.lastUsed = null;
    
    this.audit(`endpoint_registered`);
  }

  // Execute the API call
  async execute(data = {}) {
    // In production, would make actual HTTP request
    // For now, return simulated response
    this.lastUsed = new Date().toISOString();
    this.audit(`endpoint_executed`, { endpoint: this.endpoint, method: this.method });
    return {
      status: 'simulated',
      endpoint: this.endpoint,
      method: this.method,
      data,
      timestamp: new Date().toISOString()
    };
  }

  // Get endpoint status
  getStatus() {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      endpoint: this.endpoint,
      status: this.status,
      lastUsed: this.lastUsed
    };
  }

  // Audit
  audit(action, details = {}) {
    this.dashboard.audit(`${action}`, { ...details, tenantId: this.dashboard.config.tenantId });
  }
}

export class IntegrationRegistry {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.integrations = new Map(); // integrationId -> APIEndpoint
    this.partnerIntegrations = new Map(); // partner -> list of integrations
  }

  // Register new integration
  registerIntegration(integrationId, config) {
    const endpoint = new APIEndpoint({
      id: integrationId,
      name: config.name,
      type: config.type || 'rest',
      endpoint: config.endpoint,
      method: config.method || 'GET',
      auth: config.auth,
      tenantScoped: config.tenantScoped || true
    });
    
    this.integrations.set(integrationId, endpoint);
    this.audit(`integration_registered`, { integrationId });
    return endpoint;
  }

  // Get integration by ID
  getIntegration(integrationId) {
    return this.integrations.get(integrationId);
  }

  // List all integrations
  listIntegrations() {
    return Array.from(this.integrations.values());
  }

  // Execute integration
  executeIntegration(integrationId, data = {}) {
    const endpoint = this.integrations.get(integrationId);
    if (endpoint) {
      return endpoint.execute(data);
    }
    return { status: 'error', message: 'integration_not_found' };
  }

  // Partner integration management
  registerPartnerIntegration(partnerId, integrationId) {
    this.partnerIntegrations.set(partnerId, this.integrations.get(integrationId) || null);
    this.audit(`partner_integration_registered`, { partnerId, integrationId });
  }

  // Get partner integrations
  getPartnerIntegrations(partnerId) {
    return this.partnerIntegrations.get(partnerId) || [];
  }

  // Audit
  audit(action, details = {}) {
    this.dashboard.audit(`${action}`, { ...details, tenantId: this.dashboard.config.tenantId });
  }
