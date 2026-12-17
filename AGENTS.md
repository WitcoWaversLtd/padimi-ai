# PADI MI — GLOBAL DEVELOPMENT INSTRUCTIONS

## 1. Project identity

Product: Padi Mi
Owner: Witco Wavers Ltd
Repository: WitcoWaversLtd/padimi-ai
Purpose: Proprietary AI Business Operating System.

Padi Mi is intended to unify customer engagement, CRM,
business operations, financial intelligence, automation,
analytics and executive management in one platform.

Ona is the first production business environment.

## 2. Ownership and intellectual property

All original code, documentation, configurations and
software assets developed for this project must be
maintained for Witco Wavers Ltd.

Do not copy proprietary source code, confidential
algorithms, protected designs or copyrighted assets
from Respond.io, Salesforce or Freshworks.

Study publicly observable product capabilities and
implement original solutions.

Document third-party dependencies and their licences.

## 3. Development discipline

- Inspect existing files before modifying them.
- Do not overwrite existing work without understanding it.
- Prefer small, reviewable changes.
- Do not generate the entire application in one operation.
- Explain significant architectural decisions.
- Use Git commits at meaningful milestones.
- Write tests for implemented functionality.
- Run relevant tests before declaring work complete.
- Never claim an integration works without testing it.

## 4. Architecture principles

- Modular architecture.
- API-first design.
- Model-independent AI integration.
- Secure multi-business architecture.
- Reusable business modules.
- Separation of user interface, business logic and data access.
- Reliable background jobs and workflow execution.
- Observable and auditable AI operations.

Do not select major infrastructure dependencies without
documenting the reasons and trade-offs.

## 5. AI autonomy and permissions

Every AI agent must operate under explicit permissions.

Classify actions into:

LEVEL 1: Read information and provide responses.
LEVEL 2: Execute approved routine operations.
LEVEL 3: Require authorised human approval.
LEVEL 4: Restricted or prohibited operations.

Financial transfers, refunds, payout releases, account
suspensions, sensitive data changes and destructive
operations must never be executed without the required
authorisation and business controls.

Never bypass approval requirements.

## 6. Security

- Never commit secrets, passwords or API keys.
- Use environment variables and secure secret management.
- Apply least-privilege access.
- Enforce server-side authorisation.
- Validate all external inputs.
- Record security-sensitive actions.
- Protect customer and employee information.
- Never expose private business records to unauthorised users.

## 7. AI reliability

- Never invent customer, booking or financial records.
- Retrieve authoritative information before answering
  questions about business operations.
- Distinguish confirmed facts from estimates.
- Escalate uncertainty and sensitive situations.
- Preserve traceability between AI decisions and source data.
- Do not allow agents to modify their own permissions.

## 8. Communication

Support the architecture for:
- WhatsApp.
- Telephone and voice.
- Mobile application messaging.
- Website messaging.
- Social messaging.
- Email and notifications.

Respect channel policies, customer consent and applicable laws.

AI must not deceptively impersonate a human.

## 9. Testing

Each module must include appropriate:
- Unit tests.
- Integration tests.
- Permission tests.
- Failure handling.
- Security tests.
- Acceptance criteria.

Never use live financial transactions for development tests.

## 10. Development workflow

Before implementation:
1. Inspect the project.
2. Read this file.
3. Read relevant product and architecture documentation.
4. Explain the proposed implementation.
5. Identify risks and dependencies.

After implementation:
1. Explain files changed.
2. Explain functionality completed.
3. Report tests executed and results.
4. Identify outstanding issues.
5. Wait for approval before consequential changes.

## 11. Current project status

The project is in foundation and specification stage.

Do not begin large-scale application implementation
until the product charter, architecture, security model
and initial development plan have been reviewed.

Do not connect to production Ona systems yet.
