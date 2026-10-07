# Flow Traces

## Flow: Login and issue session cookie
1. [src/components/auth/login-form.tsx](../../src/components/auth/login-form.tsx) — `onSubmit()` posts credentials to `/api/auth/login`
2. [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) — `POST()` parses JSON with `parseJsonBody()`
3. [src/lib/validation/authSchemas.ts](../../src/lib/validation/authSchemas.ts) — `loginSchema.parse()` validates email and password shape
4. [src/services/authService.ts](../../src/services/authService.ts) — `login()` loads the user, verifies the password, and creates a session (lines 13-40); both failure paths throw the same "Invalid email or password." (lines 17 and 23)
5. [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) — `findActiveByEmail()` loads the account row, `isActive: true` only (lines 15-22)
6. [src/lib/auth/password.ts](../../src/lib/auth/password.ts) — `verifyPassword()` compares the plaintext password to the bcrypt hash (line 8). Note the unknown-email path returns before bcrypt runs, so it answers faster than the wrong-password path; the message is identical but the timing is not
7. [src/lib/auth/session.ts](../../src/lib/auth/session.ts) — `createUserSession()` generates 32 random bytes, hashes them, and persists the session with a 12-hour expiry (lines 34-47)
8. [src/repositories/sessionRepository.ts](../../src/repositories/sessionRepository.ts) — `create()` writes the session record
9. Returns 200 and [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) sets the `omni_session` cookie

## Flow: Load inbox list
1. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) — renders `useInbox({ status })`
2. [src/hooks/useInbox.ts](../../src/hooks/useInbox.ts) — issues `GET /api/inbox`
3. [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts) — `GET = withAuth(...)` (line 13); the exported function is the wrapper, so step 4 runs before the handler body
4. [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) — resolves the session with `getSessionFromToken()` (lines 31-32), 401 if null (lines 34-36), then calls the handler (line 42)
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
This is the production path for a real viewer request:
1. A client sends `POST /api/canned-responses` with the viewer's session cookie
2. [src/app/api/canned-responses/route.ts](../../src/app/api/canned-responses/route.ts) — `POST = withAuth(...)` (line 18)
3. [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) — resolves the viewer session (lines 31-36)
4. [src/lib/http/request.ts](../../src/lib/http/request.ts) — `parseJsonBody()` validates the body with `createCannedResponseSchema` (route line 19); a malformed body stops here with 400
5. [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) — `create()` calls `assertPermission(session, "cannedResponse:create")` (line 41)
6. [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts) — `hasPermission()` returns false because `VIEWER` is not in line 18; `assertPermission()` throws `forbidden()` (line 31)
7. [src/lib/http/responses.ts](../../src/lib/http/responses.ts) — `handleRouteError()` converts the `AppError` into a 403 JSON response (lines 29-40)
8. Returns `{ error: { code: "FORBIDDEN", message: "Role VIEWER cannot perform cannedResponse:create.", details: null } }`

How [src/test/auth-permissions.test.ts](../../src/test/auth-permissions.test.ts) differs: it mocks `getSessionFromToken` and the entire `cannedResponseService` (lines 8-17), and makes the mocked `create` reject with `forbidden()` (line 34). Steps 1-4 and 7-8 run for real in the test; steps 5-6 do not. See [testing-rationale.md](./testing-rationale.md).

## Flow: Invalid CLOSED -> PENDING transition rejection
1. [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts) — calls `conversationService.transitionConversationStatus()` directly (lines 55-70), with `@/lib/db` mocked so `$transaction` just runs the callback
2. [src/services/conversationService.ts](../../src/services/conversationService.ts) — `assertPermission(session, "conversation:status")` passes for `AGENT` (line 268)
3. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `findById()` (mocked in the test) provides the current conversation snapshot (service line 271)
4. [src/services/conversationService.ts](../../src/services/conversationService.ts) — `allowedStatusTransitions.CLOSED` is `[]`, so the check at line 277 fails and `badRequest()` is thrown at line 278, before any write or audit call
5. Returns an exception that [src/lib/http/responses.ts](../../src/lib/http/responses.ts) would map to a 400 `BAD_REQUEST` at the route boundary (lines 29-40)

## Flow: Successful status change (OPEN -> RESOLVED)
1. [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) — a status button calls `onStatusChange({ status })` (line 291)
2. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) — `runAction()` wraps `actions.updateStatus.mutateAsync` (line 137)
3. [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) — `updateStatus` posts to `/api/conversations/${conversationId}/status` (lines 48-56)
4. [src/app/api/conversations/[conversationId]/status/route.ts](../../src/app/api/conversations/[conversationId]/status/route.ts) — `withAuth` then params + `updateConversationStatusSchema` (lines 13-15)
5. [src/services/conversationService.ts](../../src/services/conversationService.ts) — `transitionConversationStatus()`: permission (268), transactional read (271), table check (277), write with both due dates nulled because the target is RESOLVED (281-292), write confirmation (294-296), audit `conversation.status_changed` (298-308)
6. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) — `updateConversation()` runs `updateMany` scoped by `{ id, organizationId }` (lines 170-177) and returns `{ count }`; back in the service, any count other than 1 throws `notFound("Conversation could not be updated.")` before the audit row is written
7. Back in the hook, `invalidate()` refetches inbox, detail and timeline (lines 10-16); the row now reads `slaState: "PAUSED"`

## Flow: Load a contact timeline
1. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) — `selectedContactId` comes from the loaded detail (line 32) and feeds `useContactTimeline()` (line 34)
2. [src/hooks/useContactTimeline.ts](../../src/hooks/useContactTimeline.ts) — enabled only when a contact id exists (line 10); fetches `/api/contacts/${contactId}/timeline`
3. [src/app/api/contacts/[contactId]/timeline/route.ts](../../src/app/api/contacts/[contactId]/timeline/route.ts) — `withAuth`, then `contactIdParamsSchema.parse()` (line 13)
4. [src/services/contactService.ts](../../src/services/contactService.ts) — `getTimeline()` checks `contact:viewTimeline` (line 14), loads the graph (line 16), 404 if missing (lines 18-20), flattens messages, notes and assignment events into one array (lines 24-63), sorts newest first by ISO string (line 65)
5. [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) — `findTimeline()` is one `findFirst` with nested includes (lines 15-73), so the whole history is one Prisma call rather than an N+1 loop
6. Returns `{ contact, events }`

## Flow: Server-rendered page gate
1. Browser requests `/inbox`
2. [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx) — `dynamic = "force-dynamic"` (line 7) so the session check runs per request; reads the cookie (lines 10-11)
3. [src/lib/auth/session.ts](../../src/lib/auth/session.ts) — `getSessionFromToken()` hashes and looks up the token (lines 49-67)
4. No session: `redirect("/login")` (page line 14). Session: renders `<InboxPageClient viewer={session} />` (line 17); the client never receives the raw token because the cookie is `httpOnly`

## Flow: Logout
1. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) — "Sign out" button posts to `/api/auth/logout` (line 80), then navigates to `/login` (line 81) whether or not the request succeeded
2. [src/app/api/auth/logout/route.ts](../../src/app/api/auth/logout/route.ts) — not wrapped in `withAuth`; reads the cookie (line 13), `destroySessionByToken()` deletes the row by hash (line 14), then overwrites the cookie with an empty value expiring at the epoch (lines 17-25)
3. Calling logout without a cookie is a no-op that still returns `{ success: true }`

## Exercises

1. **Goal:** trace the reply flow with a debugger or `console.log` at each numbered step. **Check:** you observe the session resolve before `postReplySchema` runs, and the audit row is written with the same transaction client (`tx`) as the message.
2. **Goal:** find what refreshes after an assignment. **Check:** all three query keys in `invalidate()` refetch, but `["canned-responses"]` does not.
3. **Goal:** predict the timeline order for the seeded renewal thread. **Check:** newest first; the lead's note and the two assignment events all have `createdAt` equal to seed time, so they sort above the inbound SMS sent one hour earlier.
4. **Goal:** trace a status change whose write matches no row. **Check:** in [tests/runtime-conversation-update-count.test.mjs](../../tests/runtime-conversation-update-count.test.mjs) the fixture returns `{ count: 0 }` (line 24); the recorded call order is `tx`, `find`, `update` with no `audit`, and the error has status 404. A step-by-step version is in [astraupskill/07-TRACE-LAB.md](../../astraupskill/07-TRACE-LAB.md).
