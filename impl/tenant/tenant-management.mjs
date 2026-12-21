// Tenant Management Module for Padi Mi
// Multi-tenant architecture with complete isolation

export class TenantManager {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.activeTenants = new Map();
    this.pendingTenants = new Map();
    this.roleHierarchy = new Map();
  }

  // Create new tenant
  async createTenant(tenantId, name, industry = 'general', ownerData = {}) {
    const tenant = this.dashboard.registerBusiness(tenantId, {
      name,
      industry
    });
    
    await this.dashboard.createTenant(tenantId, {
      name,
      industry
    });
    
    this.activeTenants.set(tenantId, {
      id: tenantId,
      name,
      industry,
      status: 'active',
      created: new Date().toISOString(),
      businesses: new Map(),
      companies: new Map(),
      brands: new Map(),
      branches: new Map()
    });
    
    this.audit(`tenant_${tenantId}_created`, { name, industry });
    return { tenant, success: true };
  }

  // Add subsidiary to tenant
  addSubsidiary(tenantId, subsidiaryId, subsidiaryName) {
    const tenant = this.dashboard.getTenant(tenantId);
    if (tenant) {
      tenant.companies.set(subsidiaryId, {
        id: subsidiaryId,
        name: subsidiaryName,
        type: 'subsidiary'
      });
      this.audit(`subsidiary_${subsidiId}_added`, { tenantId });
      return { success: true };
    }
    return { success: false, error: 'tenant_not_found' };
  }

  // Add brand to tenant
  addBrand(tenantId, brandId, brandName) {
    const tenant = this.dashboard.getTenant(tenantId);
    if (tenant) {
      tenant.brands.set(brandId, {
        id: brandId,
        name: brandName
      });
      this.audit(`brand_${brandId}_added`, { tenantId });
      return { success: true };
    }
    return { success: false, error: 'tenant_not_found' };
  }

  // Add branch to company
  addBranch(tenantId, companyId, branchId, branchName) {
    const tenant = this.dashboard.getTenant(tenantId);
    if (tenant && tenant.companies) {
      tenant.companies.get(companyId)?.branches.set(branchId, {
        id: branchId,
        name: branchName
      });
      this.audit(`branch_${branchId}_added`, { tenantId });
      return { success: true };
    }
    return { success: false, error: 'tenant_or_company_not_found' };
  }

  // Role management
  assignRole(tenantId, roleId, roleName, permissions = []) {
    const tenant = this.dashboard.getTenant(tenantId);
    if (tenant) {
      tenant.roles.set(roleId, {
        id: roleId,
        name: roleName,
        permissions,
        tenantScoped: true
      });
      this.audit(`role_${roleId}_assigned`, { tenantId });
      return { success: true };
    }
    return { success: false, error: 'tenant_not_found' };
  }

  // Permission assignment
  assignPermission(tenantId, permissionId, permissionName, actions = []) {
    const tenant = this.dashboard.getTenant(tenantId);
    if (tenant) {
      tenant.permissions.set(permissionId, {
        id: permissionId,
        name: permissionName,
        actions,
        tenantScoped: true
      });
      this.audit(`permission_${permissionId}_assigned`, { tenantId });
      return { success: true };
    }
    return { success: false, error: 'tenant_not_found' };
  }

  // Employee/team assignment
  assignEmployee(tenantId, employeeId, roleId) {
    const tenant = this.dashboard.getTenant(tenantId);
    if (tenant) {
      this.audit(`employee_${employeeId}_assigned_to_role_${roleId}`, { tenantId });
      return { success: true };
    }
    return { success: false, error: 'tenant_not_found' };
  }

  // Get tenant state
  getTenantState(tenantId) {
    return this.activeTenants.get(tenantId);
  }

  // Audit logging helper
  audit(action, details = {}) {
    this.dashboard.audit(`${action}`, { ...details, tenantId: this.dashboard.config.tenantId });
  }
}
