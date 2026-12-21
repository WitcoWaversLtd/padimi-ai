// Business Registration Script for Padi Mi
// Registers a new business into the Padi Mi system

import { UniversalDashboard } from '../impl/dashboard/universal-dashboard.mjs';
import { BusinessRegistration } from '../impl/dashboard/business-registration.mjs';

async function main() {
  const dashboard = new UniversalDashboard({ tenantId: 'padi-mi-universal' });
  const registration = new (await import('../impl/dashboard/business-registration.mjs')).BusinessRegistration(dashboard);
  
  const businessId = 'test-business-001';
  const config = {
    name: 'Test Corporation',
    industry: 'technology',
    description: 'A test business for development verification',
    website: 'https://test-corp.example.com',
    contactEmail: 'dev@test-corp.example.com',
    contactPhone: '+1-555-0123',
    tenantId: 'test-tenant'
  };
  
  try {
    const result = await registration.registerBusiness(businessId, config);
    console.log('Business registered successfully!');
    console.log('Business ID:', businessId);
    console.log('Businesses in dashboard:', dashboard.businesses.size);
  } catch (e) {
    console.error('Registration failed:', e.message);
  }
}

main().catch(console.error);
