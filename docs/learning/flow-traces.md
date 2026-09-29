# Flow Traces

## Flow: Login and issue session cookie
1. [src/components/auth/login-form.tsx](../../src/components/auth/login-form.tsx) — `onSubmit()` posts credentials to `/api/auth/login`
2. [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) — `POST()` parses JSON with `parseJsonBody()`
3. [src/lib/validation/authSchemas.ts](../../src/lib/validation/authSchemas.ts) — `loginSchema.parse()` validates email and password shape
4. [src/services/authService.ts](../../src/services/authService.ts) — `login()` loads the user, verifies the password, and creates a session
5. [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) — `findActiveByEmail()` loads the account row
6. [src/lib/auth/password.ts](../../src/lib/auth/password.ts) — `verifyPassword()` compares the plaintext password to the hash
7. [src/lib/auth/session.ts](../../src/lib/auth/session.ts) — `createUserSession()` hashes the token and persists the session
8. [src/repositories/sessionRepository.ts](../../src/repositories/sessionRepository.ts) — `create()` writes the session record
9. Returns 200 and [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) sets the `omni_session` cookie

## Flow: Load inbox list
1. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) — renders `useInbox({ status })`
2. [src/hooks/useInbox.ts](../../src/hooks/useInbox.ts) — issues `GET /api/inbox`
3. [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts) — `GET()` parses filters and delegates to the service
4. [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) — resolves the session with `getSessionFromToken()`
5. [src/lib/http/request.ts](../../src/lib/http/request.ts) — `parseSearchParams()` validates the filter query
6. [src/services/inboxService.ts](../../src/services/inboxService.ts) — `listInbox()` checks permission and shapes the read model
7. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `listInbox()` performs the tenant-scoped Prisma query
8. [src/lib/sla/slaPolicy.ts](../../src/lib/sla/slaPolicy.ts) — `getSlaState()` derives the SLA health indicator
9. Returns `{ conversations }`

## Flow: Post a reply and refresh dependent views
1. [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) — reply form submit calls `onReply()`
2. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) — `runAction()` delegates to the mutation
3. [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) — `postReply.mutateAsync()` issues `POST /api/conversations/[conversationId]/messages`
4. [src/app/api/conversations/[conversationId]/messages/route.ts](../../src/app/api/conversations/[conversationId]/messages/route.ts) — validates params and body
5. [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) — authenticates the request
6. [src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts) — `conversationIdParamsSchema.parse()` and `postReplySchema.parse()`
7. [src/services/conversationService.ts](../../src/services/conversationService.ts) — `postReply()` checks permissions, blocks closed threads, writes the reply, updates summary fields, and logs an audit event
8. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `findById()`, `createMessage()`, and `updateConversation()`
9. [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts) — `create()` records `conversation.reply_posted`
10. [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) — invalidates `["inbox"]`, `["conversation", id]`, and `["contact-timeline", contactId]`

## Flow: Reassign a thread from bot to human
1. [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) — assignment form submit calls `onAssign()`
2. [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) — `assignConversation.mutateAsync()` posts to `/api/conversations/[conversationId]/assign`
3. [src/app/api/conversations/[conversationId]/assign/route.ts](../../src/app/api/conversations/[conversationId]/assign/route.ts) — parses `assignConversationSchema`
4. [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) — authenticates and injects the session
5. [src/services/conversationService.ts](../../src/services/conversationService.ts) — `assignConversation()` checks `conversation:assign`, loads the conversation plus assignee, updates the current owner, writes an assignment event, and logs an audit event
6. [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) — `findAssignableById()` ensures the new assignee belongs to the same org and allowed role set
7. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `updateConversation()` and `createAssignmentEvent()`
8. [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts) — `create()` records `conversation.reassigned`
9. Returns `{ success: true }`

## Flow: Permission rejection for canned response creation
1. [src/test/auth-permissions.test.ts](../../src/test/auth-permissions.test.ts) — posts to `POST /api/canned-responses` using a mocked viewer session
2. [src/app/api/canned-responses/route.ts](../../src/app/api/canned-responses/route.ts) — accepts the POST and passes through `withAuth()`
3. [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) — resolves the viewer session
4. [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) — `create()` calls `assertPermission(session, "cannedResponse:create")`
5. [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts) — throws `forbidden()`
6. [src/lib/http/responses.ts](../../src/lib/http/responses.ts) — `handleRouteError()` converts the `AppError` into a 403 JSON response
7. Returns `{ error: { code: "FORBIDDEN" } }`

## Flow: Invalid CLOSED -> PENDING transition rejection
1. [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts) — calls `conversationService.transitionConversationStatus()`
2. [src/services/conversationService.ts](../../src/services/conversationService.ts) — `transitionConversationStatus()` checks the current conversation status against `allowedStatusTransitions`
3. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `findById()` provides the current conversation snapshot
4. [src/services/conversationService.ts](../../src/services/conversationService.ts) — throws `badRequest()` before any write or audit call
5. Returns an exception that [src/lib/http/responses.ts](../../src/lib/http/responses.ts) would later map to a 400 at the route boundary
