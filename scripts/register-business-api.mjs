// Business Registration API Script for Padi Mi
// Registers a new business into the Padi Mi system via the dashboard

import { UniversalDashboard } from '/Users/mac/PadiMi-Bridge/impl/dashboard/universal-dashboard.mjs';

async function registerBusiness() {
  const dashboard = new UniversalDashboard({ tenantId: 'padi-mi-universal' });
  
  // Register a new business
  const businessId = 'my-business-001';
  dashboard.registerBusiness(businessId, {
    name: 'My Business',
    industry: 'technology',
    description: 'A business for the Padi Mi system',
    website: 'https://mybusiness.example.com',
    contactEmail: 'contact@mybusiness.example.com',
    contactPhone: '+1-555-0123'
  });
  
  console.log('=== Business Registration Result ===');
  console.log('Business ID:', businessId);
  console.log('Business Name:', dashboard.businesses.get(businessId)?.name);
  console.log('Industry:', dashboard.businesses.get(businessId)?.industry);
  console.log('Status:', dashboard.businesses.get(businessId)?.status);
  console.log('Created At:', dashboard.businesses.get(businessId)?.createdAt);
  console.log('');
  console.log('Business successfully registered into Padi Mi system!');
  console.log('The business is now part of the universal dashboard and can be');
  console.log('configured with modules, workflows, and integrations.');
}

registerBusiness().catch(console.error);
