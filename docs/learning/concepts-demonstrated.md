# Concepts Demonstrated

## Service layer
Where to look: [src/services/conversationService.ts](../../src/services/conversationService.ts) — `postReply()`, `assignConversation()`, and `transitionConversationStatus()` own business rules instead of the routes.
Also see: [src/services/inboxService.ts](../../src/services/inboxService.ts) for a read-model shaping service, not just a write workflow.
Risk if wrong: Route handlers become the only place behavior exists, which makes review, testing, and reuse brittle.

## Repository pattern
Where to look: [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `listInbox()` and `findById()` are the only places Prisma query shape for conversations lives.
Also see: [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) for a nested graph read.
Risk if wrong: Tenant scoping and query performance concerns get scattered across services and components.

## Zod validation boundary
Where to look: [src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts) — `postReplySchema`, `assignConversationSchema`, and `updateConversationStatusSchema`.
Also see: [src/lib/http/request.ts](../../src/lib/http/request.ts) for `parseJsonBody()` and `parseSearchParams()`.
Risk if wrong: Malformed transport input leaks into services and produces confusing or unsafe behavior.

## Auth/session flow
Where to look: [src/lib/auth/session.ts](../../src/lib/auth/session.ts) — `createUserSession()` and `getSessionFromToken()` define the server-trusted identity lifecycle.
Also see: [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) for cookie issuance.
Risk if wrong: Cookies become forgeable identity instead of an opaque pointer to server state.

## Role-based access control
Where to look: [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts) — `permissionMatrix` and `assertPermission()`.
Also see: [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) for a concrete restricted action.
Risk if wrong: Users gain accidental write access or lose access silently, and review becomes guesswork.

## Status and state transitions
Where to look: [src/services/conversationService.ts](../../src/services/conversationService.ts) — `allowedStatusTransitions` and `transitionConversationStatus()`.
Also see: [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts) for the invalid transition guard.
Risk if wrong: Reporting, SLA handling, and workflow semantics drift from reality.

## Audit logging
Where to look: [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts) — `create()` persists audit events.
Also see: [src/services/conversationService.ts](../../src/services/conversationService.ts) and [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) for where audit writes are coupled to mutations.
Risk if wrong: Sensitive operational changes happen without a durable review trail.

## Multi-tenancy
Where to look: [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — every conversation query includes `organizationId`.
Also see: [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) `findAssignableById()` and [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) `findTimeline()`.
Risk if wrong: Cross-tenant data leakage and privilege escalation.

## Denormalized read model shaping
Where to look: [src/services/inboxService.ts](../../src/services/inboxService.ts) — `listInbox()` converts raw ORM rows into `InboxConversation`.
Also see: [src/lib/sla/slaPolicy.ts](../../src/lib/sla/slaPolicy.ts) for computed SLA state.
Risk if wrong: The UI starts depending on raw database columns and duplicates backend rules.

## Query cache coordination
Where to look: [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) — `invalidate()` refreshes inbox, detail, and timeline together after a mutation.
Also see: [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) for orchestration.
Risk if wrong: Operators see stale ownership, stale status, or stale timeline data after a successful write.
