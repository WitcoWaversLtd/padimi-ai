// Business Agent Capabilities for Padi Mi
// Reusable agent templates for common business functions, configurable not hard-coded

/**
 * Business Agent Templates
 * Provides pre-configured agent setups for common business functions.
 * Each template defines agent configuration, permitted tools, and operational limits.
 * Templates are configurable - users can modify parameters without changing code.
 */
export class BusinessAgentTemplates {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.customAgents = new Map(); // agentId -> custom config
    this.templateLibrary = new Map(); // templateName -> template config
  }

  // ============================================================
  // Template Library - Pre-configured business agent templates
  // ============================================================

  // Executive BI Agent - High-level business intelligence
  getExecutiveBITemplate() {
    return {
      name: 'Executive BI Agent',
      description: 'Provides business overview, key metrics, and strategic insights',
      type: 'bi',
      capabilities: ['executive_summary', 'metric_tracking', 'trend_analysis', 'variance_detection'],
      tenantScopes: ['all'],
      allowedOperations: [
        'read:executive_dashboard',
        'read:financial_summary',
        'read:operational_metrics',
        'create:report'
      ],
      restrictedOperations: [
        'write:financial_data',
        'write:customer_data'
      ],
      approvalRequired: [
        'write:financial_data',
        'write:customer_data'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 50,
        maxExecutionTimeMs: 30000
      },
      description: 'Provides business overview, key metrics, and strategic insights for executive decision-making'
    };
  }

  // Finance Agent - Financial operations and analysis
  getFinanceTemplate() {
    return {
      name: 'Finance Agent',
      description: 'Handles financial operations, reporting, and analysis',
      type: 'finance',
      capabilities: ['financial_reporting', 'budget_analysis', 'cash_flow_management', 'variance_tracking'],
      tenantScopes: ['finance', 'all'],
      allowedOperations: [
        'read:financial_data',
        'read:budget_info',
        'read:reports',
        'create:financial_report',
        'create:budget_summary'
      ],
      restrictedOperations: [
        'write:financial_data',
        'admin:financial_settings'
      ],
      approvalRequired: [
        'write:financial_data',
        'admin:financial_settings'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 100,
        maxExecutionTimeMs: 60000
      },
      description: 'Handles financial operations, reporting, and analysis for finance team operations'
    };
  }

  // Customer Service Agent - Customer support and relationship management
  getCustomerServiceTemplate() {
    return {
      name: 'Customer Service Agent',
      description: 'Provides customer support, handles inquiries, and manages relationships',
      type: 'customer_service',
      capabilities: ['ticket_management', 'inquiry_response', 'issue_resolution', 'customer_lookup'],
      tenantScopes: ['customer_service', 'all'],
      allowedOperations: [
        'read:customer_data',
        'read:ticket_history',
        'create:ticket',
        'update:ticket',
        'create:customer_note'
      ],
      restrictedOperations: [
        'admin:customer_data',
        'delete:ticket'
      ],
      approvalRequired: [
        'admin:customer_data',
        'delete:ticket'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 200,
        maxExecutionTimeMs: 15000
      },
      description: 'Provides customer support, handles inquiries, and manages customer relationships'
    };
  }

  // Sales CRM Agent - Sales pipeline and CRM management
  getSalesCRMTemplate() {
    return {
      name: 'Sales CRM Agent',
      description: 'Manages sales pipeline, tracks opportunities, and supports CRM operations',
      type: 'sales_crm',
      capabilities: ['pipeline_management', 'opportunity_tracking', 'quote_generation', 'customer_profiling'],
      tenantScopes: ['sales', 'all'],
      allowedOperations: [
        'read:lead_data',
        'read:opportunity_data',
        'create:lead',
        'update:lead',
        'create:opportunity',
        'create:quote'
      ],
      restrictedOperations: [
        'admin:lead_data',
        'delete:opportunity'
      ],
      approvalRequired: [
        'admin:lead_data',
        'delete:opportunity'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 150,
        maxExecutionTimeMs: 30000
      },
      description: 'Manages sales pipeline, tracks opportunities, and supports CRM operations'
    };
  }

  // Marketing Agent - Marketing campaigns and analytics
  getMarketingTemplate() {
    return {
      name: 'Marketing Agent',
      description: 'Manages marketing campaigns, tracks performance, and supports marketing operations',
      type: 'marketing',
      capabilities: ['campaign_management', 'performance_analytics', 'lead_generation', 'content_creation'],
      tenantScopes: ['marketing', 'all'],
      allowedOperations: [
        'read:campaign_data',
        'read:performance_metrics',
        'create:campaign',
        'update:campaign',
        'create:content'
      ],
      restrictedOperations: [
        'admin:campaign_budget',
        'delete:campaign'
      ],
      approvalRequired: [
        'admin:campaign_budget',
        'delete:campaign'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 150,
        maxExecutionTimeMs: 30000
      },
      description: 'Manages marketing campaigns, tracks performance, and supports marketing operations'
    };
  }

  // HR Agent - Human resources operations
  getHrTemplate() {
    return {
      name: 'HR Agent',
      description: 'Handles HR operations, employee management, and compliance',
      type: 'hr',
      capabilities: ['employee_onboarding', 'policy_lookup', 'compliance_check', 'benefits_management'],
      tenantScopes: ['hr', 'all'],
      allowedOperations: [
        'read:employee_data',
        'read:policy_documents',
        'create:employee_record',
        'update:employee_record',
        'create:leave_request',
        'create:performance_review'
      ],
      restrictedOperations: [
        'admin:employee_salary',
        'delete:employee_record'
      ],
      approvalRequired: [
        'admin:employee_salary',
        'delete:employee_record'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 100,
        maxExecutionTimeMs: 30000
      },
      description: 'Handles HR operations, employee management, and compliance'
    };
  }

  // Project Management Agent - Project tracking and delivery
  getProjectManagementTemplate() {
    return {
      name: 'Project Management Agent',
      description: 'Tracks project progress, manages tasks, and supports delivery',
      type: 'project_management',
      capabilities: ['task_tracking', 'milestone_monitoring', 'resource_allocation', 'status_reporting'],
      tenantScopes: ['project_management', 'all'],
      allowedOperations: [
        'read:project_data',
        'read:task_list',
        'create:task',
        'update:task',
        'create:milestone',
        'update:milestone'
      ],
      restrictedOperations: [
        'admin:project_budget',
        'delete:task'
      ],
      approvalRequired: [
        'admin:project_budget',
        'delete:task'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 150,
        maxExecutionTimeMs: 30000
      },
      description: 'Tracks project progress, manages tasks, and supports delivery'
    };
  }

  // Data Analysis Agent - Data analysis and insights
  getDataAnalysisTemplate() {
    return {
      name: 'Data Analysis Agent',
      description: 'Performs data analysis, generates insights, and supports data-driven decisions',
      type: 'data_analysis',
      capabilities: ['data_queries', 'trend_analysis', 'pattern_detection', 'visualization'],
      tenantScopes: ['data_analysis', 'all'],
      allowedOperations: [
        'read:dataset',
        'read:query_results',
        'create:analysis',
        'create:visualization'
      ],
      restrictedOperations: [
        'admin:dataset',
        'write:production_data'
      ],
      approvalRequired: [
        'admin:dataset',
        'write:production_data'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 200,
        maxExecutionTimeMs: 60000
      },
      description: 'Performs data analysis, generates insights, and supports data-driven decisions'
    };
  }

  // IT Support Agent - IT infrastructure and support
  getITSupportTemplate() {
    return {
      name: 'IT Support Agent',
      description: 'Provides IT support, infrastructure management, and troubleshooting',
      type: 'it_support',
      capabilities: ['incident_management', 'system_monitoring', 'troubleshooting', 'resource_management'],
      tenantScopes: ['it_support', 'all'],
      allowedOperations: [
        'read:system_status',
        'read:incident_history',
        'create:incident',
        'update:incident',
        'restart:service'
      ],
      restrictedOperations: [
        'admin:system_config',
        'delete:incident'
      ],
      approvalRequired: [
        'admin:system_config',
        'delete:incident'
      ],
      operatingLimits: {
        maxExecutionsPerDay: 100,
        maxExecutionTimeMs: 30000
      },
      description: 'Provides IT support, infrastructure management, and troubleshooting'
    };
  }

  // Create a custom agent from a template
  createAgentFromTemplate(templateName, customizations = {}) {
    const templateMap = {
      'executive-bi': this.getExecutiveBITemplate(),
      'finance': this.getFinanceTemplate(),
      'customer-service': this.getCustomerServiceTemplate(),
      'sales-crm': this.getSalesCRMTemplate(),
      'marketing': this.getMarketingTemplate(),
      'hr': this.getHrTemplate(),
      'project-management': this.getProjectManagementTemplate(),
      'data-analysis': this.getDataAnalysisTemplate(),
      'it-support': this.getITSupportTemplate()
    };

    const template = templateMap[templateName];
    if (!template) {
      throw new Error(`Unknown template: ${templateName}. Available: ${Object.keys(templateMap).join(', ')}`);
    }

    // Merge template with customizations
    const agentConfig = {
      name: customizations.name || template.name,
      type: customizations.type || template.type,
      capabilities: customizations.capabilities || template.capabilities,
      tenantScopes: customizations.tenantScopes || template.tenantScopes,
      allowedOperations: customizations.allowedOperations || template.allowedOperations,
      restrictedOperations: customizations.restrictedOperations || template.restrictedOperations,
      approvalRequired: customizations.approvalRequired || template.approvalRequired,
      operatingLimits: customizations.operatingLimits || template.operatingLimits,
      description: customizations.description || template.description,
      createdAt: new Date().toISOString()
    };

    return agentConfig;
  }

  // List all available templates
  listTemplates() {
    const templates = {
      'executive-bi': this.getExecutiveBITemplate(),
      'finance': this.getFinanceTemplate(),
      'customer-service': this.getCustomerServiceTemplate(),
      'sales-crm': this.getSalesCRMTemplate(),
      'marketing': this.getMarketingTemplate(),
      'hr': this.getHrTemplate(),
      'project-management': this.getProjectManagementTemplate(),
      'data-analysis': this.getDataAnalysisTemplate(),
      'it-support': this.getITSupportTemplate()
    };

    return Object.keys(templates);
  }
}
