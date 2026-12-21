// Universal Application Dashboard for Padi Mi
// Build once, configure for many, integrate everything, automate intelligently

export class UniversalDashboard {
  constructor(config = {}) {
    this.tenants = new Map();
    this.businesses = new Map();
    this.modules = new Map();
    this.permissions = new Map();
    this.workflows = new Map();
    this.integrations = new Map();
    this.activeTenant = null;
    this.navigationState = {
      view: 'dashboard',
      path: [],
      query: {}
    };
    this.userSettings = {
      theme: 'light',
      language: 'en',
      dashboardView: 'default'
    };
    this.agentArchitecture = {
      tenantScoped: true,
      permissionChecks: new Map(),
      auditLog: []
    };
    this.initialize(config);
  }

  initialize(config) {
    // Setup from configuration - no hard-coded industry specifics
    this.config = {
      tenantId: config.tenantId || 'default',
      tenantName: config.tenantName || 'Padi Mi Tenant',
      allowedIndustries: config.allowedIndustries || [],
      integrationPoints: config.integrationPoints || [],
      autoAutomation: config.autoAutomation || false
    };
    
    // Initialize active tenant
    if (config.tenantId) {
      this.setActiveTenant(config.tenantId);
    }
    
    // Initialize audit logging
    this.audit('dashboard_init', { configVersion: '1.0.0' });
  }

  // Business registration and onboarding
  registerBusiness(businessId, businessData) {
    this.businesses.set(businessId, {
      id: businessId,
      name: businessData.name,
      industry: businessData.industry || 'general',
      subsidiaries: new Map(),
      brands: new Map(),
      branches: new Map(),
      createdAt: new Date().toISOString(),
      status: 'active'
    });
    this.audit('business_registered', { businessId, industry: businessData.industry });
    return this.businesses.get(businessId);
  }

  // Organisation and multi-tenant management
  createTenant(tenantId, tenantData) {
    this.tenants.set(tenantId, {
      id: tenantId,
      name: tenantData.name,
      companies: new Map(),
      companiesSubsidiaries: new Map(),
      brands: new Map(),
      branches: new Map(),
      roles: new Map(),
      permissions: new Map(),
      createdAt: new Date().toISOString()
    });
    this.audit('tenant_created', { tenantId, name: tenantData.name });
    return this.tenants.get(tenantId);
  }

  // Multiple companies, subsidiaries, brands and branches
  addSubsidiary(tenantId, subsidiaryId, subsidiaryData) {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      tenant.companies.set(subsidiaryId, {
        id: subsidiaryId,
        name: subsidiaryData.name,
        type: 'subsidiary',
        parentTenant: tenantId
      });
      this.audit('subsidiary_added', { tenantId, subsidiaryId });
    }
  }

  addBrand(tenantId, brandId, brandData) {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      tenant.brands.set(brandId, {
        id: brandId,
        name: brandData.name,
        type: 'brand',
        parentTenant: tenantId
      });
      this.audit('brand_added', { tenantId, brandId });
    }
  }

  addBranch(tenantId, branchId, branchData) {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      tenant.companies.get(branchData.companyId)?.branches.set(branchId, {
        id: branchId,
        name: branchData.name,
        type: 'branch',
        parentCompany: branchData.companyId
      });
      this.audit('branch_added', { tenantId, branchId });
    }
  }

  // Employee, team, role and permission management
  assignRole(tenantId, roleId, roleData) {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      tenant.roles.set(roleId, {
        id: roleId,
        name: roleData.name,
        permissions: roleData.permissions || [],
        tenantScoped: true,
        createdAt: new Date().toISOString()
      });
      this.audit('role_assigned', { tenantId, roleId });
    }
  }

  assignPermission(tenantId, permissionId, permissionData) {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      tenant.permissions.set(permissionId, {
        id: permissionId,
        name: permissionData.name,
        actions: permissionData.actions || [],
        tenantScoped: true,
        createdAt: new Date().toISOString()
      });
      this.audit('permission_assigned', { tenantId, permissionId });
    }
  }

  // Employee assignment (simplified)
  assignEmployee(tenantId, employeeId, employeeData, roleId) {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      // In full implementation, would add to employee registry
      this.audit('employee_assigned', { tenantId, employeeId, roleId });
    }
  }

  // Configurable business modules
  registerModule(moduleId, moduleConfig) {
    const tenantScopes = moduleConfig.tenantScopes || [];
    this.modules.set(moduleId, {
      id: moduleId,
      name: moduleConfig.name,
      type: moduleConfig.type || 'general',
      capabilities: moduleConfig.capabilities || [],
      tenantScopes,
      tenantScoped: tenantScopes.length > 0,
      status: 'pending',
      createdAt: new Date().toISOString()
    });
    this.audit('module_registered', { moduleId, name: moduleConfig.name, tenantScopes });
    return this.modules.get(moduleId);
  }

  activateModule(moduleId, tenantId) {
    const module = this.modules.get(moduleId);
    if (module) {
      if (module.tenantScoped && tenantId) {
        // Activate for specific tenant only
        if (!module.tenantActivation) module.tenantActivation = new Map();
        module.tenantActivation.set(tenantId, 'active');
        module.status = 'active';
      } else if (!module.tenantScoped) {
        // Global module - activate universally
        module.status = 'active';
      }
      this.audit('module_activated', { moduleId, tenantId, status: module.status });
    }
  }

  // Get module activation status for a specific tenant
  getModuleActivation(moduleId, tenantId) {
    const module = this.modules.get(moduleId);
    if (module) {
      if (module.tenantScoped && module.tenantActivation) {
        return module.tenantActivation.get(tenantId) || 'pending';
      }
      return module.status;
    }
    return 'not_found';
  }

  // Get all active modules for a tenant
  getActiveModulesForTenant(tenantId) {
    const active = [];
    for (const [moduleId, module] of this.modules) {
      if (module.status === 'active') {
        const activation = this.getModuleActivation(moduleId, tenantId);
        if (activation === 'active' || module.tenantScoped === false) {
          active.push(moduleId);
        }
      }
    }
    return active;
  }

  // Check if a tenant has permission to use a module's capability
  canTenantPerform(moduleId, tenantId, capability) {
    const module = this.modules.get(moduleId);
    if (!module) return false;

    // Check tenant scoping
    if (module.tenantScoped && module.tenantActivation) {
      const activation = module.tenantActivation.get(tenantId);
      if (!activation) return false;
    }

    // Check capability
    if (module.capabilities.includes(capability)) {
      return true;
    }

    // Check if module has general capability
    if (module.capabilities.includes('*')) return true;

    return false;
  }

  // Workflow and automation foundations
  createWorkflow(workflowId, workflowConfig) {
    this.workflows.set(workflowId, {
      id: workflowId,
      name: workflowConfig.name,
      steps: workflowConfig.steps || [],
      triggers: workflowConfig.triggers || [],
      tenantScoped: workflowConfig.tenantScoped || true,
      status: 'defined',
      createdAt: new Date().toISOString()
    });
    this.audit('workflow_created', { workflowId });
    return this.workflows.get(workflowId);
  }

  executeWorkflow(workflowId, data) {
    const workflow = this.workflows.get(workflowId);
    if (workflow && workflow.status === 'defined') {
      // Execute workflow steps
      workflow.status = 'running';
      this.audit('workflow_started', { workflowId });
      return { status: 'started', workflowId };
    }
    return { status: 'not_found_or_defined' };
  }

  // Integration and API foundations
  registerIntegration(integrationId, integrationConfig) {
    this.integrations.set(integrationId, {
      id: integrationId,
      name: integrationConfig.name,
      type: integrationConfig.type || 'rest',
      endpoint: integrationConfig.endpoint,
      auth: integrationConfig.auth || {},
      tenantScoped: integrationConfig.tenantScoped || true,
      status: 'registered',
      createdAt: new Date().toISOString()
    });
    this.audit('integration_registered', { integrationId });
    return this.integrations.get(integrationId);
  }

  // AI agent architecture with tenant-scoped permissions
  configureAgent(agentId, agentConfig) {
    this.agentArchitecture.agentPermissions = this.agentArchitecture.agentPermissions || new Map();
    this.agentArchitecture.agentPermissions.set(agentId, {
      id: agentId,
      name: agentConfig.name,
      tenantScopes: agentConfig.tenantScopes || ['default'],
      allowedOperations: agentConfig.allowedOperations || [],
      restrictedOperations: agentConfig.restrictedOperations || [],
      createdAt: new Date().toISOString()
    });
    this.audit('agent_configured', { agentId });
    return this.agentArchitecture.agentPermissions.get(agentId);
  }

  // Security, audit logging and tenant isolation
  audit(action, details) {
    this.agentArchitecture.auditLog.push({
      timestamp: new Date().toISOString(),
      action,
      details,
      tenantId: this.config.tenantId
    });
    // In production, would write to immutable audit log
    // console.debug(`AUDIT: [${this.config.tenantId}] ${action}:`, details);
  }

  getAuditLog() {
    return this.agentArchitecture.auditLog;
  }

  getTenant(tenantId) {
    return this.tenants.get(tenantId);
  }

  getBusiness(businessId) {
    return this.businesses.get(businessId);
  }

  // Application foundation methods

  // Switch active tenant and load its organisation
  setActiveTenant(tenantId) {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      this.activeTenant = tenantId;
      this.navigationState = {
        view: 'dashboard',
        path: ['tenant', tenantId],
        query: {}
      };
      this.audit('tenant_switched', { tenantId });
      return tenant;
    }
    this.activeTenant = null;
    this.navigationState = {
      view: 'dashboard',
      path: [],
      query: {}
    };
    return null;
  }

  // Get active tenant
  getActiveTenant() {
    return this.activeTenant ? this.tenants.get(this.activeTenant) : null;
  }

  // List all tenants
  listTenants() {
    return Array.from(this.tenants.entries()).map(([id, tenant]) => ({
      id,
      name: tenant.name,
      industry: tenant.industry,
      companies: tenant.companies ? Array.from(tenant.companies.keys()) : [],
      brands: tenant.brands ? Array.from(tenant.brands.keys()) : [],
      roles: tenant.roles ? Array.from(tenant.roles.keys()) : []
    }));
  }

  // Get organisational tree for a tenant
  getOrganisationalTree(tenantId) {
    const tenant = this.tenants.get(tenantId);
    if (!tenant) return null;
    
    return {
      tenantId,
      tenantName: tenant.name,
      subsidiaries: tenant.companies ? Array.from(tenant.companies.values()).map(c => ({
        id: c.id,
        name: c.name,
        type: 'subsidiary'
      })) : [],
      brands: tenant.brands ? Array.from(tenant.brands.values()).map(b => ({
        id: b.id,
        name: b.name,
        type: 'brand'
      })) : [],
      branches: tenant.branches ? Array.from(tenant.branches.values()).map(b => ({
        id: b.id,
        name: b.name,
        type: 'branch',
        companyId: b.parentCompany
      })) : [],
      roles: tenant.roles ? Array.from(tenant.roles.values()).map(r => ({
        id: r.id,
        name: r.name,
        permissions: r.permissions
      })) : [],
      permissions: tenant.permissions ? Array.from(tenant.permissions.values()).map(p => ({
        id: p.id,
        name: p.name,
        actions: p.actions
      })) : [],
      employees: tenant.employees ? Array.from(tenant.employees.values()).map(e => ({
        id: e.id,
        name: e.name,
        roleId: e.roleId
      })) : []
    };
  }

  // Get current navigation state
  getNavigationState() {
    return { ...this.navigationState };
  }

  // Set navigation state
  setNavigationState(state) {
    this.navigationState = { ...state };
    this.audit('navigation_state_set', { state });
  }

  // Get user settings
  getUserSettings() {
    return { ...this.userSettings };
  }

  // Update user settings
  updateUserSettings(settings) {
    this.userSettings = { ...this.userSettings, ...settings };
    this.audit('user_settings_updated', { settings: this.userSettings });
  }
}

