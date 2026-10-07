# Build Journal

## Stage 1 — Project framing
Built the product around a conversation-first support model rather than separate per-channel ticket tables. The main decision was whether to model email/chat/SMS/social as separate thread types or as message events inside one canonical `Conversation`.
Options considered:
1. Separate tables per channel. Pro: channel-specific fields stay isolated. Con: cross-channel history and handoff logic become join-heavy and inconsistent.
2. One conversation aggregate with per-message channels. Pro: thread coherence, assignment history, and SLA visualization stay centralized. Con: some channel-specific metadata has to be normalized.
3. Hybrid with per-channel thread tables plus a synthetic parent thread. Pro: flexible on paper. Con: more indirection and more failure modes.
Chosen: option 2 in [prisma/schema.prisma](../../prisma/schema.prisma) with `Conversation`, `ConversationMessage`, and `ConversationIdentity`.
Why it won: it matches the product requirement most directly and produces a codebase that is easier to trace in [src/services/conversationService.ts](../../src/services/conversationService.ts).
What junior/mid/senior engineers notice differently:
- Junior: one thread per customer feels simpler.
- Mid: the unified conversation model removes duplicated assignment and SLA logic.
- Senior: the real payoff is fewer integrity bugs when a customer switches channels mid-issue.

## Stage 2 — Stack and transport boundary
Confirmed the default stack: Next.js, React, TypeScript, PostgreSQL, Prisma, Tailwind, Zod, React Query, and REST. The main decision was REST vs tRPC.
Options considered:
1. REST routes in `src/app/api`. Pro: explicit request lifecycle and easier docs. Con: more boilerplate.
2. tRPC. Pro: fewer transport types to write. Con: hides the HTTP boundary that this project is supposed to teach from.
Chosen: REST through route handlers like [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts).
Why it won: the user asked for code-anchored teaching around request movement, and REST makes the `route -> validation -> service -> repository` chain visible.
What junior/mid/senior engineers notice differently:
- Junior: extra route files look repetitive.
- Mid: those files keep transport concerns isolated.
- Senior: explicit boundaries make auth, monitoring, and future client compatibility easier.

## Stage 3 — Multi-tenancy and auth design
Included multi-tenancy because the product is naturally organization-scoped. The main decision was whether to keep auth demo-simple or make tenant context first-class from day one.
Options considered:
1. Single-tenant auth with an easy future refactor. Pro: less code now. Con: tenant isolation never gets exercised.
2. Cookie session plus `organizationId` on every repository query. Pro: realistic and reviewable. Con: more boilerplate.
3. External auth library with mocked tenant membership. Pro: less homemade auth code. Con: more abstraction than this project needs.
Chosen: option 2 using [src/lib/auth/session.ts](../../src/lib/auth/session.ts), [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), and tenant-scoped repositories such as [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts).
Why it won: the product would be unrealistic without tenant isolation, and the repository comments make the isolation decisions easy to audit.
What junior/mid/senior engineers notice differently:
- Junior: the repeated `organizationId` filters feel redundant.
- Mid: the filters are defensive programming against leaked ids.
- Senior: repeated explicit scoping is preferable to clever hidden scoping in high-risk products.

## Stage 4 — Domain schema and repositories
Built the Prisma schema and repository layer for users, sessions, contacts, identities, conversations, messages, notes, assignment events, canned responses, SLA policies, and audit logs.
Built files:
- [prisma/schema.prisma](../../prisma/schema.prisma)
- [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts)
- [src/repositories/sessionRepository.ts](../../src/repositories/sessionRepository.ts)
- [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts)
- [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts)
- [src/repositories/cannedResponseRepository.ts](../../src/repositories/cannedResponseRepository.ts)
- [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts)
Why: this keeps Prisma-specific logic out of routes and services.

## Stage 5 — Services and workflow rules
Built the service layer for login, inbox shaping, conversation workflows, contact timelines, and canned responses.
Built files:
- [src/services/authService.ts](../../src/services/authService.ts)
- [src/services/inboxService.ts](../../src/services/inboxService.ts)
- [src/services/conversationService.ts](../../src/services/conversationService.ts)
- [src/services/contactService.ts](../../src/services/contactService.ts)
- [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts)
Why: the service layer is where permission checks, transactions, state transitions, and audit logging belong.

## Stage 6 — Routes and UI
Built App Router pages, API routes, hooks, and the inbox workspace UI.
Built files:
- [src/app/login/page.tsx](../../src/app/login/page.tsx)
- [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx)
- [src/app/api/**](../../src/app/api)
- [src/hooks/useInbox.ts](../../src/hooks/useInbox.ts)
- [src/hooks/useConversationDetail.ts](../../src/hooks/useConversationDetail.ts)
- [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts)
- [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx)
- [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx)
- [src/components/inbox/contact-timeline.tsx](../../src/components/inbox/contact-timeline.tsx)
Why: the UI now reflects the real backend boundaries rather than bypassing them.

## Stage 7 — Tests and verification
Added focused tests in [src/test](../../src/test) for auth enforcement, validation, status transitions, and tenant scoping. The original author records verifying the project with `npm run lint`, `npm run test`, and `npm run build`.

Review note (documentation pass): that verification could not be repeated on this export because it contains no `node_modules`, and installing was out of scope. What *was* re-checked: every relative link in the docs resolves, the line references in the docs match the current files, and the status table, permission matrix and SLA thresholds behave as documented when copied into a scratch `node --test` file (10 of 10 passed). Treat the lint/test/build claim above as the author's record, not as re-verified.

Later addition: [tests/runtime-conversation-update-count.test.mjs](../../tests/runtime-conversation-update-count.test.mjs) and its loader [tests/helpers/load-typescript.mjs](../../tests/helpers/load-typescript.mjs) arrived with the status write-confirmation fix. They run under `node --test`, not Vitest; see [testing-rationale.md](./testing-rationale.md).

## PR Slices

### Slice 1 — Conversation-first data model and tenant-aware schema
Purpose in one sentence: Establish the core relational model and tenant boundary before any workflow code exists.
Only the files containing novel logic:
- [prisma/schema.prisma](../../prisma/schema.prisma)
- [prisma/seed.ts](../../prisma/seed.ts)
- [src/types/domain.ts](../../src/types/domain.ts)
For the 2–3 most important files in the slice: what a reviewer should verify and approximately where in the file to look
- [prisma/schema.prisma](../../prisma/schema.prisma): verify that `Conversation`, `ConversationMessage`, and `ConversationIdentity` support multi-channel threading; inspect the model block definitions in the middle of the file.
- [prisma/schema.prisma](../../prisma/schema.prisma): verify `platformRole`, `organizationRole`, and `organizationId` separation near `model User`.
- [prisma/seed.ts](../../prisma/seed.ts): verify the seeded conversations actually cover a cross-channel handoff example around the `renewalConversation` create block.
One thing a junior reviewer would approve without questioning that a stronger reviewer would flag: a missing `organizationId` on one nested relation because the parent already has tenant context.

### Slice 2 — Auth, sessions, and permission map
Purpose in one sentence: Create a reviewable auth boundary with explicit role-to-permission mapping.
Only the files containing novel logic:
- [src/lib/auth/session.ts](../../src/lib/auth/session.ts)
- [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts)
- [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts)
- [src/services/authService.ts](../../src/services/authService.ts)
- [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts)
For the 2–3 most important files in the slice: what a reviewer should verify and approximately where in the file to look
- [src/lib/auth/session.ts](../../src/lib/auth/session.ts): verify token hashing and expiration cleanup around `hashSessionToken()` and `getSessionFromToken()`.
- [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts): verify the `permissionMatrix` actually matches product expectations near the top of the file.
- [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts): verify 401 handling happens before routes execute in the wrapper function.
One thing a junior reviewer would approve without questioning that a stronger reviewer would flag: a permission check that exists only in a component and not in the service or route path.

### Slice 3 — Repository and service layer for inbox workflows
Purpose in one sentence: Put the durable business logic behind thin route handlers.
Only the files containing novel logic:
- [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts)
- [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts)
- [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts)
- [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts)
- [src/services/inboxService.ts](../../src/services/inboxService.ts)
- [src/services/conversationService.ts](../../src/services/conversationService.ts)
- [src/services/contactService.ts](../../src/services/contactService.ts)
- [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts)
For the 2–3 most important files in the slice: what a reviewer should verify and approximately where in the file to look
- [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts): verify every Prisma query is tenant-scoped, especially nested includes in `findById()`.
- [src/services/conversationService.ts](../../src/services/conversationService.ts): verify the transaction boundaries in `postReply()`, `assignConversation()`, and `transitionConversationStatus()`.
- [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts): verify the permission gate is the first step in `create()`.
One thing a junior reviewer would approve without questioning that a stronger reviewer would flag: mutating the conversation row and writing the audit event outside the same transaction.

### Slice 4 — API routes, hooks, and operator workspace UI
Purpose in one sentence: Connect the browser to the service layer without letting React own business rules.
Only the files containing novel logic:
- [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts)
- [src/app/api/conversations/[conversationId]/route.ts](../../src/app/api/conversations/[conversationId]/route.ts)
- [src/app/api/conversations/[conversationId]/messages/route.ts](../../src/app/api/conversations/[conversationId]/messages/route.ts)
- [src/app/api/conversations/[conversationId]/assign/route.ts](../../src/app/api/conversations/[conversationId]/assign/route.ts)
- [src/app/api/contacts/[contactId]/timeline/route.ts](../../src/app/api/contacts/[contactId]/timeline/route.ts)
- [src/hooks/useInbox.ts](../../src/hooks/useInbox.ts)
- [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts)
- [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx)
- [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx)
For the 2–3 most important files in the slice: what a reviewer should verify and approximately where in the file to look
- [src/app/api/conversations/[conversationId]/messages/route.ts](../../src/app/api/conversations/[conversationId]/messages/route.ts): verify route code is thin and all meaningful behavior is delegated.
- [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts): verify cache invalidation hits inbox, detail, and timeline after success.
- [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx): verify it orchestrates selected state and errors without reimplementing backend rules.
One thing a junior reviewer would approve without questioning that a stronger reviewer would flag: a route that returns raw Prisma rows directly to the UI.

### Slice 5 — Tests and code-anchored learning docs
Purpose in one sentence: Lock in the risky behaviors and document how to read the codebase.
Only the files containing novel logic:
- [src/test/auth-permissions.test.ts](../../src/test/auth-permissions.test.ts)
- [src/test/validation-boundary.test.ts](../../src/test/validation-boundary.test.ts)
- [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts)
- [src/test/tenant-isolation.test.ts](../../src/test/tenant-isolation.test.ts)
- [docs/architecture/**](../../docs/architecture)
- [docs/learning/**](../../docs/learning)
For the 2–3 most important files in the slice: what a reviewer should verify and approximately where in the file to look
- [src/test/tenant-isolation.test.ts](../../src/test/tenant-isolation.test.ts): verify the assertion actually checks for `organizationId` in the repository query call.
- [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts): verify the invalid transition fails before any write or audit mock is invoked.
- [docs/learning/flow-traces.md](../../docs/learning/flow-traces.md): verify each flow names the real files and functions in order.
One thing a junior reviewer would approve without questioning that a stronger reviewer would flag: docs that sound plausible but do not actually match the code paths in the repository.

## Retrospective: what a stronger reviewer would flag in the shipped slices

Each item below was confirmed against the current code. They are listed against the slice where the review should have caught them.

- **Slice 1.** The seed writes `ChannelSlaPolicy` rows, but no slice ever reads them; SLA deadlines exist only because the seed hard-codes them (for example [prisma/seed.ts](../../prisma/seed.ts) line 208, `firstResponseDueAt: addMinutes(subHours(now, 1), 60)`). Slice 1's own "junior would approve" warning (a nested relation missing `organizationId`) does apply in one place: the `identities` include in `contactRepository.findTimeline()` ([src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) lines 23-25) has no org filter, unlike every sibling include.
- **Slice 2.** `toSessionUser()` ([src/lib/auth/session.ts](../../src/lib/auth/session.ts) lines 19-32) does not check `user.isActive`, so deactivation does not end existing sessions. `requirePageSession()` (lines 69-78) and `ensurePermission()` ([src/lib/middleware/withRole.ts](../../src/lib/middleware/withRole.ts) lines 21-23) were shipped with no callers, and no route passes the `roles` option that would activate `ensureAnyRole()`.
- **Slice 3.** The transaction boundaries are right, but `transitionConversationStatus()` checks a snapshot (line 271) and writes with `updateMany({ where: { id, organizationId } })` without the expected status; two concurrent transitions can both pass. As shipped, the service also ignored the returned `count` and audited regardless. That part has since been fixed: the result is kept (line 281) and anything other than `count === 1` throws 404 before the audit (lines 294-296), with the original file preserved in [astraupskill/snapshots/src-services-conversationService.ts.before](../../astraupskill/snapshots/src-services-conversationService.ts.before). The missing status predicate is still open. `assignConversation()` has the same shape: the `fromAssigneeId` written to the event (line 240) is whatever the snapshot said, so two concurrent reassignments record the same "from". `postReply()` nulls both due dates (lines 150-151), which makes every replied thread `PAUSED` forever.
- **Slice 4.** `runAction()` ([src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) lines 46-53) swallows errors, so the reply and handoff forms clear their drafts even when the server rejects them. The status buttons ([src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) lines 282-296) offer every status instead of the legal next states. The header tile labelled "Open threads" counts every conversation in the current filter (`summary.total`, lines 39 and 68), not only `OPEN` ones. `mapConversationDetail()` hard-codes `fromAssigneeName: null` and `toAssigneeName: null` ([src/services/conversationService.ts](../../src/services/conversationService.ts) lines 84-85) although the ids are stored.
- **Slice 5.** The viewer 403 test mocks the service that contains the permission check, so it cannot fail if the matrix regresses; the validation test's payload is invalid in two fields at once. Details in [testing-rationale.md](./testing-rationale.md).

None of these is a cross-tenant leak: every conversation, contact, message, note and assignment query that takes an id also takes `organizationId`, and the one test that checks scoping matches the code.
