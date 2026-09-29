# Guided Reading Path

## Step 1 — src/types/domain.ts
**Why read this:** This file tells you what the rest of the app is trying to preserve: roles, channels, statuses, and the read-model shapes sent to the UI.
**What to look for:** The split between persistence concepts and UI-friendly read models such as `InboxConversation` and `ConversationDetail`.
**What to trace:** It is imported by [src/services/inboxService.ts](../../src/services/inboxService.ts), [src/services/conversationService.ts](../../src/services/conversationService.ts), [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts), and multiple hooks in `src/hooks`.
**What a junior would likely miss:** They often treat type files as passive metadata, but here this file quietly controls the language the service layer and UI agree on.

## Step 2 — src/lib/auth/session.ts
**Why read this:** It shows how the app converts a database session into a trusted request context.
**What to look for:** `createUserSession()`, `getSessionFromToken()`, and the hashed-token design.
**What to trace:** Called by [src/services/authService.ts](../../src/services/authService.ts), [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), [src/app/page.tsx](../../src/app/page.tsx), and [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx).
**What a junior would likely miss:** Raw cookies are not trusted identity; the database lookup is the real auth boundary.

## Step 3 — src/lib/auth/permissions.ts
**Why read this:** This is the central RBAC map for the product.
**What to look for:** The `permissionMatrix` and `assertPermission()`.
**What to trace:** Called by [src/services/conversationService.ts](../../src/services/conversationService.ts), [src/services/inboxService.ts](../../src/services/inboxService.ts), [src/services/contactService.ts](../../src/services/contactService.ts), and [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts).
**What a junior would likely miss:** Adding a new route without a new permission is how authorization slowly rots.

## Step 4 — src/lib/middleware/withAuth.ts
**Why read this:** It shows the API boundary before a route hits business logic.
**What to look for:** Shared session lookup, optional role guarding, and shared error handling.
**What to trace:** Used by every authenticated route under [src/app/api](../../src/app/api).
**What a junior would likely miss:** The wrapper is not just convenience; it keeps 401 behavior consistent across the API surface.

## Step 5 — src/lib/validation/conversationSchemas.ts
**Why read this:** This is where transport inputs become trusted business inputs.
**What to look for:** `assignConversationSchema`, `postReplySchema`, and `updateConversationStatusSchema`.
**What to trace:** Read by [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts), [src/app/api/conversations/[conversationId]/messages/route.ts](../../src/app/api/conversations/[conversationId]/messages/route.ts), [src/app/api/conversations/[conversationId]/assign/route.ts](../../src/app/api/conversations/[conversationId]/assign/route.ts), and [src/app/api/canned-responses/route.ts](../../src/app/api/canned-responses/route.ts).
**What a junior would likely miss:** Route params need validation too, not just JSON bodies.

## Step 6 — src/services/authService.ts
**Why read this:** It shows the cleanest small service in the codebase.
**What to look for:** `login()` and how it keeps credential rules out of the route.
**What to trace:** Called only by [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts); it calls [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) and [src/lib/auth/session.ts](../../src/lib/auth/session.ts).
**What a junior would likely miss:** Account enumeration protection comes from the identical error path, not from a comment.

## Step 7 — src/repositories/conversationRepository.ts
**Why read this:** This is the highest-risk repository in the app because it touches tenant-scoped inbox data.
**What to look for:** The repeated `organizationId` filters and the difference between `listInbox()` and `findById()`.
**What to trace:** Called by [src/services/inboxService.ts](../../src/services/inboxService.ts) and [src/services/conversationService.ts](../../src/services/conversationService.ts); it calls Prisma in [src/lib/db.ts](../../src/lib/db.ts).
**What a junior would likely miss:** Nested includes still need explicit tenant filters when the data is sensitive.

## Step 8 — src/services/inboxService.ts
**Why read this:** It is a good example of a read-model shaping service instead of a write-heavy workflow.
**What to look for:** How it converts ORM rows into `InboxConversation` and computes SLA state through [src/lib/sla/slaPolicy.ts](../../src/lib/sla/slaPolicy.ts).
**What to trace:** Called by [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts); it calls [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts).
**What a junior would likely miss:** Read services are still business logic because they define the operator's mental model.

## Step 9 — src/services/conversationService.ts
**Why read this:** This is the load-bearing workflow file for the whole product.
**What to look for:** `getConversationDetail()`, `postReply()`, `assignConversation()`, and `transitionConversationStatus()`.
**What to trace:** Called by routes under [src/app/api/conversations](../../src/app/api/conversations); it calls [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts), [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts), and [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts).
**What a junior would likely miss:** Transactions are not there for style; they protect denormalized conversation state and audit history from partial writes.

## Step 10 — src/repositories/contactRepository.ts
**Why read this:** It shows a more complex nested read with repeated tenant scoping.
**What to look for:** The contact lookup plus nested `messages`, `notes`, and `assignmentEvents`.
**What to trace:** Called by [src/services/contactService.ts](../../src/services/contactService.ts).
**What a junior would likely miss:** A timeline query is where accidental N+1s and accidental leaks love to hide.

## Step 11 — src/app/api/conversations/[conversationId]/messages/route.ts
**Why read this:** It is the clearest end-to-end route example.
**What to look for:** Param parsing, body parsing, auth wrapper usage, and the lean handoff to the service layer.
**What to trace:** Called by [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts); it calls [src/services/conversationService.ts](../../src/services/conversationService.ts).
**What a junior would likely miss:** Good routes are boring on purpose because the important behavior is somewhere easier to test.

## Step 12 — src/hooks/useConversationActions.ts
**Why read this:** It shows how the client layer stays thin while still being realistic.
**What to look for:** React Query mutations plus cache invalidation of inbox, detail, and timeline data.
**What to trace:** Called by [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx); it calls REST routes under `src/app/api/conversations`.
**What a junior would likely miss:** Cache invalidation is part of correctness, not just UX polish.

## Step 13 — src/components/inbox/inbox-page-client.tsx
**Why read this:** It is the UI composition root for the operator workspace.
**What to look for:** How selected conversation state, hooks, and mutation error handling stay out of the presentational subcomponents.
**What to trace:** Called by [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx); it calls hooks in `src/hooks` and components in `src/components/inbox`.
**What a junior would likely miss:** The component is not doing business logic, but it is doing orchestration, which is a separate responsibility.
