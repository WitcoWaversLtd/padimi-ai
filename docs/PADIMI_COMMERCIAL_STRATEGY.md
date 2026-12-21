# PADIMI COMMERCIAL STRATEGY

Version: 1.0
Date: 2026-12-21
Status: Strategic framework; no live commercialisation authorised

## 1. Subscription architecture

- `platform_subscriptions` links tenants to plans (`enterprise`, `professional`, `trial` seeded locally).
- Platform Admin can view subscriptions; plan/status/seats are managed by platform-level permission.
- Subscription state must gate module activation and seat allocation in future milestones.

## 2. Pricing framework

Pricing dimensions (not yet approved):
- Per-organisation base platform fee.
- Per-seat employee/user charges.
- Module and integration bundles by domain tier.
- AI usage tiers by model routing and volume.
- Enterprise custom agreements.

Final prices require owner approval and market evidence.

## 3. Usage metering

Required meters: active organisations, active users, API calls, integration executions, workflow runs, AI tokens/tool calls, storage, webhook deliveries. Metering must be tenant-scoped and auditable. No billing is derived from unverified estimates.

## 4. Billing

- No payment provider is connected.
- No live financial transaction is authorised without owner approval.
- Invoicing, refunds and disputes must be handled through governed operations with approval for sensitive actions.
- Financial data remains tenant-scoped and access-controlled.

## 5. Marketplace economics

- Future marketplace for modules and integrations (domain 19).
- Listing requires security review and compatibility verification.
- Revenue sharing and developer terms require owner approval.
- No universal-compatibility claim; supported standards and limits must be documented.

## 6. Enterprise plans

Enterprise requirements: dedicated tenant boundaries, SLA, audit export, SSO, custom retention, priority support, deployment options. These depend on the scale and security milestones in `PADIMI_ROADMAP.md`.

## 7. Commercial launch dependencies

1. Version-controlled implementation (R-001).
2. Port/architecture alignment (R-002).
3. Codex security review (R-006).
4. AI permission conformance (R-007).
5. Metering and billing model approval.
6. Owner launch authorisation.

No public deployment, external financial commitment or live payment integration before these are satisfied.
