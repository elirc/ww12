# Load-Bearing Files

## src/lib/auth/session.ts
- What it does: Creates and resolves database-backed sessions from cookies.
- What calls it: [src/services/authService.ts](../../src/services/authService.ts), [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), [src/app/page.tsx](../../src/app/page.tsx), [src/app/login/page.tsx](../../src/app/login/page.tsx), [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx)
- What it calls: [src/repositories/sessionRepository.ts](../../src/repositories/sessionRepository.ts), `cookies()` from Next
- What would break or become insecure if this file were wrong: Cookie forgery, session fixation, or orphaned sessions
- What a junior engineer would likely miswrite here: Storing a raw token in the database and trusting cookie claims directly

## src/lib/auth/permissions.ts
- What it does: Maps organization roles to named product permissions
- What calls it: [src/services/inboxService.ts](../../src/services/inboxService.ts), [src/services/conversationService.ts](../../src/services/conversationService.ts), [src/services/contactService.ts](../../src/services/contactService.ts), [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts)
- What it calls: [src/lib/http/errors.ts](../../src/lib/http/errors.ts)
- What would break or become insecure if this file were wrong: Users would gain or lose access unpredictably, and audits would stop being trustworthy
- What a junior engineer would likely miswrite here: Copy-pasting role comparisons into routes instead of keeping one permission map

## src/repositories/conversationRepository.ts
- What it does: Loads and mutates conversation threads with explicit tenant scoping
- What calls it: [src/services/inboxService.ts](../../src/services/inboxService.ts), [src/services/conversationService.ts](../../src/services/conversationService.ts)
- What it calls: [src/lib/db.ts](../../src/lib/db.ts)
- What would break or become insecure if this file were wrong: Cross-tenant thread leaks, broken inbox detail views, or partial workflow updates
- What a junior engineer would likely miswrite here: Forgetting `organizationId` on nested includes because the parent query "already looks scoped"

## src/services/conversationService.ts
- What it does: Owns replies, notes, reassignments, status transitions, audit logging, and the conversation detail read model
- What calls it: Routes under [src/app/api/conversations](../../src/app/api/conversations)
- What it calls: [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts), [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts), [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts), [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts)
- What would break or become insecure if this file were wrong: Invalid status transitions, unsafe replies to closed threads, missing audit events, or incorrect handoffs
- What a junior engineer would likely miswrite here: Spreading one workflow across multiple route files and losing the transaction boundary

## src/repositories/contactRepository.ts
- What it does: Builds the nested contact history graph used by the cross-channel timeline
- What calls it: [src/services/contactService.ts](../../src/services/contactService.ts)
- What it calls: [src/lib/db.ts](../../src/lib/db.ts)
- What would break or become insecure if this file were wrong: Contact timelines would leak notes or messages across tenants or omit important history
- What a junior engineer would likely miswrite here: Loading each conversation's history separately and creating an N+1 query pattern

## src/app/api/canned-responses/route.ts
- What it does: Exposes list and create endpoints for canned responses
- What calls it: [src/hooks/useCannedResponses.ts](../../src/hooks/useCannedResponses.ts) and the auth-permission test in [src/test/auth-permissions.test.ts](../../src/test/auth-permissions.test.ts)
- What it calls: [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), [src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts), [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts)
- What would break or become insecure if this file were wrong: Template creation could bypass auth or input validation
- What a junior engineer would likely miswrite here: Doing permission checks in the component and leaving the route effectively open

## src/hooks/useConversationActions.ts
- What it does: Binds operator actions to REST mutations and cache invalidation
- What calls it: [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx)
- What it calls: Routes under [src/app/api/conversations](../../src/app/api/conversations) through `fetchJson()`
- What would break or become insecure if this file were wrong: The UI would show stale inbox rows or timeline history after a mutation
- What a junior engineer would likely miswrite here: Invalidating only the current detail query and forgetting the list and timeline views

## prisma/schema.prisma
- What it does: Defines the relational contract for tenants, users, contacts, conversations, messages, notes, assignments, templates, SLAs, and audits
- What calls it: Prisma Client generation plus every repository in `src/repositories`
- What it calls: Nothing at runtime, but it drives the generated client in `node_modules/@prisma/client`
- What would break or become insecure if this file were wrong: Roles, relations, and tenant boundaries would drift from the code that assumes them
- What a junior engineer would likely miswrite here: Modeling channels as separate top-level thread tables and losing conversation coherence

## src/lib/http/responses.ts
- What it does: Maps thrown errors to HTTP responses: `ZodError` to 400 (lines 16-27), `AppError` to its own status (lines 29-40), everything else to a generic 500 without the stack (lines 42-51)
- What calls it: [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) line 44, [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) line 32, and every route through `ok()`
- What it calls: `NextResponse`, `ZodError`, `AppError`
- What would break or become insecure if this file were wrong: validation errors would surface as 500s (breaking client error handling and paging on-call for user typos), or internal errors would leak Prisma messages containing table names and ids
- What a junior engineer would likely miswrite here: putting the generic branch first, or returning `error.message` for unknown errors

## Verified senior findings

Each finding below was confirmed by reading the code at the cited lines. Severity is relative to this codebase.

1. **Status transition TOCTOU (medium).** [src/services/conversationService.ts](../../src/services/conversationService.ts) reads the conversation at line 271, checks `allowedStatusTransitions` at line 277, and writes at line 281 through [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) `updateConversation()`, whose `where` is only `{ id, organizationId }` (lines 171-175). The `$transaction` gives atomicity of the writes, not serialization of the read. Two concurrent requests from `RESOLVED` can both pass and the later commit wins, so a `CLOSED` (terminal) thread can end up `OPEN`, with two audit rows both saying `from: "RESOLVED"`. Half of the fix is already in place: the service keeps the result and throws `notFound()` unless `count` is exactly 1 (lines 294-296), so a write that matches no row is never audited. That guard alone does not close the race, because both racing writes match their row. Remaining fix: include `status: conversation.status` in the `where`, so the losing write returns `count: 0` and hits the existing guard. The before/after of the guard is walked through in [astraupskill/03-WORKED-CHANGE.md](../../astraupskill/03-WORKED-CHANGE.md).
2. **Deactivation does not revoke sessions (medium).** [src/lib/auth/session.ts](../../src/lib/auth/session.ts) `toSessionUser()` (lines 19-32) never checks `user.isActive`; only new logins are blocked ([src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) line 19). Window: up to 12 hours ([src/lib/config.ts](../../src/lib/config.ts) line 2).
3. **SLA clock stops forever after the first reply (product bug).** `postReply()` writes `firstResponseDueAt: null, nextResponseDueAt: null` (conversationService.ts lines 150-151); nothing ever sets a new deadline and `ChannelSlaPolicy` is never read. Every replied thread is `PAUSED`, so the "Breached SLA" tile ([src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) line 40) can only count threads nobody has answered.
4. **Draft loss on failed actions (UX bug).** `runAction()` (inbox-page-client.tsx lines 46-53) catches all errors; the reply form (conversation-detail.tsx lines 216-217) and handoff form (lines 247-248) then clear their text unconditionally.
5. **Dead guard code (maintainability).** `ensurePermission()` ([src/lib/middleware/withRole.ts](../../src/lib/middleware/withRole.ts) lines 21-23) and `requirePageSession()` (session.ts lines 69-78) have no callers; `ensureAnyRole()` runs only if a route passes `roles`, and none does. Not a hole today, because every service method begins with `assertPermission()`, but readers may assume a second layer exists.
6. **Reply channel is not tied to the contact (data integrity).** `postReplySchema` accepts any of the four channels ([src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts) lines 20-23) and `postReply()` never checks `conversation.channelLinks`; the reply form defaults to `EMAIL` (conversation-detail.tsx line 30) even for chat-only contacts like the seeded Jordan Lee.

Patterns checked and **not** found: no header- or cookie-value-trusting auth (the cookie is an opaque random token looked up by hash; `grep -rn "headers.get" src` is empty); Zod errors map to 400 on every route that uses `withAuth` or the login route; no `*/` sequences inside comments that would terminate a JSDoc block early; no in-memory stores (all state is in Postgres); every id-taking conversation, contact, message, note and assignment query carries `organizationId`.

## Debugging scenarios

- **Symptom:** a thread you closed is `OPEN` again and the audit log shows two `status_changed` rows from the same starting status a few milliseconds apart. **Where to look:** finding 1. **Cause:** two operators (or a double click before `isMutating` disabled the buttons) raced the transition. **Fix:** make the `updateMany` conditional on the expected status; the `count` check that turns a zero-row write into an error already exists (conversationService.ts lines 294-296).
- **Symptom:** "Breached SLA" shows 0 even though customers are waiting. **Where to look:** finding 3, and whether any thread still has a non-null due date. **Cause:** every thread has been replied to at least once. **Fix:** compute `nextResponseDueAt` from `ChannelSlaPolicy` when a reply is sent (and, once an inbound endpoint exists, when the customer writes back).
- **Symptom:** the assignment history panel shows reasons and "changed by" but never who it moved from or to. **Where to look:** `mapConversationDetail()` lines 79-86. **Cause:** `fromAssigneeName` and `toAssigneeName` are hard-coded `null` and the repository include for `assignmentEvents` (conversationRepository.ts lines 108-119) does not load those users. **Fix:** add relations for `fromAssigneeId`/`toAssigneeId` in the schema or look the names up from `assignableUsers`.
- **Symptom:** after a reply, the inbox row's "last activity" time moves but the order sometimes looks wrong. **Where to look:** `listInbox()` ordering (conversationRepository.ts line 28) and `lastActivityAt` ([src/services/inboxService.ts](../../src/services/inboxService.ts) line 27). **Cause:** "last activity" is `updatedAt`, which also changes on status and assignment edits, not only on messages. **Fix:** order and display by `lastOutboundAt`/`lastInboundAt` if message activity is what operators mean.
- **Symptom:** `npm run prisma:seed` fails with a foreign key error after you added a model. **Where to look:** the `deleteMany()` block at [prisma/seed.ts](../../prisma/seed.ts) lines 8-20. **Cause:** deletes run child-first in a hand-written order; a new child table must be deleted before its parent. **Fix:** add the new model's `deleteMany()` above its parent.
