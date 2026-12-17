# PADI MI — PROJECT CHARTER

Version: 2.0
Owner: Witco Wavers Ltd
Scope: Group-level platform for the entire Witco Wavers Ltd ecosystem
First deployment environment: Ona
Project repository: WitcoWaversLtd/padimi-ai

## 1. Vision

Build Padi Mi as the central proprietary AI Business Operating
System for the entire Witco Wavers Ltd ecosystem. It enables
all current and future company ventures, products and services
to manage customer relationships, communications, business
operations, financial intelligence, automation and management
reporting through one coordinated intelligence platform, while
each business's information remains isolated and authorised
group intelligence is consolidated.

## 2. Ownership model

Padi Mi and all intellectual property in it are owned by
Witco Wavers Ltd.

It is a group-level technology asset that serves all existing
and future ventures, products and services of the company. It
is not the property or subordinate system of any single
business.

It must be architected to support multiple businesses under
separate data boundaries and access permissions.

Future commercialisation may be considered separately.

## 3. Business ecosystem and scope

A "business environment" is a first-class, group-level concept.
Each company venture, product or service is registered as a
business environment on the shared platform.

Known business environments include, as examples:

- Ona
- WaversClub
- Wavers Capital
- Financial Literacy Academy
- Wavers Green Energy
- ISDMC Motor Cities
- Access Solution

Future ventures may be added as new business environments
without redesigning the core platform.

Ona is the first deployment environment and the controlled
pilot. It is not the primary business, the parent business or
the source of Padi Mi's design authority. No business is
subordinate to another by virtue of the platform.

## 4. Multi-business architecture

Multi-business support must be established from the core
platform foundation, not added after any single business
integration.

Each business environment must have logically isolated:

- Data.
- Users.
- Roles and permissions.
- Workflows.
- Financial records.
- Reporting.

Isolation must be enforced server-side on every request. A
user or process authorised in one business environment must
not obtain access to another business environment by default.

Authorised group executives must have consolidated cross-
business intelligence and reporting. Consolidation must be
provided through an explicit, permissioned aggregation path
that never bypasses per-business isolation, and every such
access must be audited.

Shared AI intelligence, orchestration and reusable modules
must operate across business environments without violating
data boundaries. They must receive business-scoped context
and credentials, must not cross boundaries on their own
initiative, and must not modify their own permissions.

No user, agent or process may expand its own permissions or
another business environment's access. Every cross-boundary
or cross-business action must be traceable and audited.

## 5. Product objectives

Padi Mi should:

- Understand business information and instructions.
- Communicate with customers and business partners.
- Manage customer relationship workflows.
- Coordinate specialised AI agents.
- Monitor business operations.
- Automate authorised routine activities.
- Analyse financial and operational information.
- Generate scheduled and on-demand reports.
- Notify executives about important events.
- Support human approval and escalation.
- Integrate with existing business systems through APIs.

## 6. Product capability areas

A. Executive Intelligence
B. Customer Relationship Management
C. Omnichannel Communication
D. AI Voice and Telephone
E. Customer Support and Case Management
F. Sales and Marketing Intelligence
G. Business Operations
H. Professional and Partner Management
I. Financial Intelligence
J. Workflow Automation
K. Analytics and Reporting
L. Security and Risk Monitoring
M. Multi-business Management
N. Mobile Executive Command Centre

## 7. Reference products

Study publicly available capabilities of:

- Respond.io
- Salesforce
- Freshworks

The objective is functional coverage and original
implementation, not copying proprietary software.

Document feature comparisons, limitations and proposed
Padi Mi improvements.

## 8. First deployment environment: Ona

Ona is the first business environment to be deployed on
Padi Mi and the controlled pilot. It is one business among
many, not the platform's parent or primary business.

Padi Mi should eventually understand and support, for Ona:

- Customers.
- Service professionals.
- Registrations and verification status.
- Service categories.
- Bookings and assignments.
- Job status and completion.
- Customer communications.
- Complaints and disputes.
- Payments and transaction status.
- Commissions and deductions.
- Refunds and payout workflows.
- Notifications and operational alerts.

The authoritative source for each data field must be
identified before integration.

No production access is authorised at this stage.

## 9. Executive communication

The platform must support an executive user through:

- WhatsApp.
- Telephone calls.
- A dedicated mobile application.

The executive must be able to request reports,
issue instructions, receive alerts and approve
restricted actions.

Authorised group executives must additionally be able to
request consolidated cross-business intelligence and
reporting, subject to section 4, with every access and
approval audited.

## 10. Autonomy model

AI autonomy must be permission-based.

Routine approved tasks may be executed automatically.

Sensitive financial, legal, security and account
management operations require explicit authorisation.

Every consequential action must be traceable.

Permissions are scoped to a single business environment by
default. Group-level and cross-business authority must be
explicitly granted and must never be inferred. AI agents
must not modify their own permissions or data boundaries.

## 11. Architecture principles

- Modular and extensible.
- Model-independent.
- API-first.
- Secure by default.
- Multi-tenant capable.
- Multi-business isolation by design.
- Shared intelligence without boundary violation.
- Explicit, audited group consolidation.
- Observable and testable.
- Cost-conscious.
- Portable across infrastructure providers.
- Company-controlled source code and deployment.

## 12. Development approach

Develop incrementally.

Each phase must have:
- A written specification.
- Defined dependencies.
- Acceptance criteria.
- Automated tests.
- Security review.
- Documented completion status.

## 13. Initial development phases

Phase 0: Product discovery, technical architecture, and
definition of the group/business model, isolation boundary
and known ventures.

Phase 1: Core platform, identity and multi-business foundation
— business registry, tenant isolation, group and business
identity, and the permission model.

Phase 2: Business data and CRM foundation, built tenant-aware.

Phase 3: AI orchestration and agent framework, business-
agnostic and operating with business-scoped context.

Phase 4: Communication and messaging.

Phase 5: Voice intelligence.

Phase 6: Workflow automation, with per-business workflow
definitions.

Phase 7: Financial and operational intelligence, with
per-business financial records.

Phase 8: Analytics and executive reporting, covering both
business-scoped reporting and explicitly authorised,
audited group consolidation.

Phase 9: Ona onboarding and controlled pilot, as the first
business deployment and not the parent business.

Phase 10: Expansion to additional business environments —
including WaversClub, Wavers Capital, Financial Literacy
Academy, Wavers Green Energy, ISDMC Motor Cities, Access
Solution and future ventures — with group consolidated
reporting made available to authorised executives.

## 14. Definition of success

Padi Mi must be a functioning, secure and reliable
software platform, not merely a visual prototype.

Every advertised capability must be implemented,
tested and documented.

Multi-business isolation and explicitly authorised, audited
cross-business reporting must be implemented, tested and
documented, not merely declared.

The company must retain control of its source code,
data, infrastructure, integrations and intellectual
property.
