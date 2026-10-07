# Concepts Demonstrated

## Service layer
Where to look: [src/services/conversationService.ts](../../src/services/conversationService.ts) — `postReply()`, `assignConversation()`, and `transitionConversationStatus()` own business rules instead of the routes.
Also see: [src/services/inboxService.ts](../../src/services/inboxService.ts) for a read-model shaping service, not just a write workflow.
Risk if wrong: Route handlers become the only place behavior exists, which makes review, testing, and reuse brittle.

## Repository pattern
Where to look: [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `listInbox()` and `findById()` are the only places the Prisma read shape for conversations lives, and `updateConversation()` (lines 156-178) is the only conversation write.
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
Caveat: the canned-responses list is not invalidated by any mutation (its key `["canned-responses"]` is not in `invalidate()`, lines 10-16), which is fine today because no UI creates canned responses.

## Transactions as a consistency boundary (and their limit)
Where to look: [src/services/conversationService.ts](../../src/services/conversationService.ts) — every mutation wraps its reads and writes in `prisma.$transaction(async (tx) => ...)` and passes `tx` down to each repository (for example lines 117-171 in `postReply()`). The repositories accept an optional `client?: DbClient` and fall back to the global client (`db()` helper, [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) lines 10-12).
Also see: [src/repositories/base.ts](../../src/repositories/base.ts) for the `DbClient = PrismaClient | Prisma.TransactionClient` type that makes this possible.
Risk if wrong: forgetting to pass `tx` to one repository call silently runs that statement outside the transaction. The limit: a transaction makes the writes atomic, but it does not make the read-then-check-then-write sequence race-free at READ COMMITTED; the status transition can still be raced (see [load-bearing-files.md](./load-bearing-files.md)).

## Write confirmation
Where to look: [src/services/conversationService.ts](../../src/services/conversationService.ts) lines 281 and 294-296 — `transitionConversationStatus()` keeps the `{ count }` returned by `updateMany` and throws `notFound()` unless exactly one row changed, before the audit row is written.
Also see: [astraupskill/02-CONCEPTS.md](../../astraupskill/02-CONCEPTS.md), which separates this postcondition from permission, lifecycle and concurrency checks.
Risk if wrong: `updateMany` does not throw when nothing matches, so without the check the audit log would record a status change that never happened. The other mutations (`postReply()`, `assignConversation()`) still ignore their `updateConversation()` count.

## Opaque server-side sessions
Where to look: [src/lib/auth/session.ts](../../src/lib/auth/session.ts) — `randomBytes(32)` at line 35, `hashSessionToken()` at lines 15-17, lazy expiry delete at lines 61-64.
Also see: [src/repositories/sessionRepository.ts](../../src/repositories/sessionRepository.ts) — the database only ever sees the hash.
Risk if wrong: a database read leak becomes account takeover if raw tokens are stored; a signed-but-not-looked-up cookie cannot be revoked at logout.

## Tenant isolation by "not found"
Where to look: [src/services/conversationService.ts](../../src/services/conversationService.ts) lines 104-106 and [src/services/contactService.ts](../../src/services/contactService.ts) lines 18-20 — an id from another org produces 404, exactly like a non-existent id.
Risk if wrong: returning 403 for "exists but not yours" lets a caller enumerate which ids exist in other tenants.

## Derived state computed at read time
Where to look: [src/lib/sla/slaPolicy.ts](../../src/lib/sla/slaPolicy.ts) — `slaState` is never stored; it is recomputed from due dates and `new Date()` on every read in both `inboxService.listInbox()` and `mapConversationDetail()`.
Risk if wrong: storing the derived value would go stale the moment the clock passes the deadline. The flip side, visible here, is that the result depends on the server clock and on whoever last wrote the due dates; since `postReply()` nulls them (conversationService.ts lines 150-151), the derived state becomes `PAUSED` permanently after the first reply.

## Self-check questions

1. Which layer would you change to let `SUPPORT_LEAD` but not `AGENT` close threads, and which type must change for TypeScript to accept it? (Answer: the matrix in permissions.ts plus the `Permission` union in [src/types/domain.ts](../../src/types/domain.ts) lines 21-29, plus one `assertPermission` call in the service.)
2. If you add a new repository method and forget `organizationId`, which existing test fails? (Answer: none. Only `listInbox()` has a scoping test.)
3. Why does the inbox show a conversation as `PAUSED` right after an agent replies, and is that a UI bug? (Answer: no; the service nulls both deadlines and nothing recomputes them.)
