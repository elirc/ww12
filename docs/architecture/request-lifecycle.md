# Request Lifecycle

A note on ordering before the walk-throughs. Every authenticated route file exports `withAuth(handler)`, so although the route file is where the request *enters*, the first code that *runs* is the wrapper in [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) lines 29-46: cookie read, session lookup, 401 if missing. Only then does the handler body parse params and body. The numbered lists below name the route file first because that is where you start reading, but session resolution always happens before any Zod parse. The consequence is that an unauthenticated request with a garbage body gets 401, never 400.

Request: Load the inbox list for the signed-in user
1. src/app/api/inbox/route.ts — exports `GET = withAuth(...)`; the handler body (lines 13-18) parses query-string filters with `inboxFiltersSchema` after the wrapper has authenticated
2. src/lib/middleware/withAuth.ts — resolves the session from the cookie via `getSessionFromToken()` and rejects with 401 if no valid session exists
3. src/lib/http/request.ts — `parseSearchParams()` validates `status`, `channel`, and `assignee`
4. src/services/inboxService.ts — `listInbox()` checks `inbox:view` and shapes the list read model
5. src/repositories/conversationRepository.ts — `listInbox()` issues the tenant-scoped Prisma query with `organizationId`
6. Returns 200 with `{ conversations: InboxConversation[] }`

Request: Post an outbound reply to a conversation
1. src/app/api/conversations/[conversationId]/messages/route.ts — validates the route param and request body
2. src/lib/middleware/withAuth.ts — verifies the session before the handler executes
3. src/lib/validation/conversationSchemas.ts — `conversationIdParamsSchema` and `postReplySchema` enforce the boundary
4. src/services/conversationService.ts — `postReply()` checks `conversation:reply`, blocks replies to CLOSED threads, writes the message, updates denormalized conversation fields, and records an audit event
5. src/repositories/conversationRepository.ts — `findById()`, `createMessage()`, and `updateConversation()` all run inside the same transaction and all carry `organizationId`
6. Returns 201 with `{ success: true }`

Request: Load a contact timeline across channels
1. src/app/api/contacts/[contactId]/timeline/route.ts — validates `contactId`
2. src/lib/middleware/withAuth.ts — verifies the session cookie and session record
3. src/lib/validation/contactSchemas.ts — `contactIdParamsSchema.parse()` rejects malformed ids
4. src/services/contactService.ts — `getTimeline()` checks `contact:viewTimeline` and flattens messages, notes, and handoffs into one timeline
5. src/repositories/contactRepository.ts — `findTimeline()` loads the tenant-scoped nested history graph
6. Returns 200 with `{ contact, events }`

Request: Viewer tries to create a canned response
1. src/app/api/canned-responses/route.ts — receives the POST; `POST = withAuth(...)` at line 18
2. src/lib/middleware/withAuth.ts — verifies the session and passes the viewer session into the handler
3. src/lib/validation/conversationSchemas.ts — the handler's `parseJsonBody(request, createCannedResponseSchema)` (route line 19) rejects malformed template payloads before business logic runs. Because this happens before the permission check, a viewer with a malformed body gets 400, not 403
4. src/services/cannedResponseService.ts — `create()` calls `assertPermission(session, "cannedResponse:create")`
5. src/lib/auth/permissions.ts — throws `forbidden()` because `VIEWER` is not allowed in `permissionMatrix`
6. Returns 403 with `{ error: { code: "FORBIDDEN", ... } }`

Request: Change a conversation's status
1. src/app/api/conversations/[conversationId]/status/route.ts — `POST = withAuth(...)` (line 13); parses `conversationIdParamsSchema` then `updateConversationStatusSchema` (lines 14-15)
2. src/lib/middleware/withAuth.ts — session lookup, 401 if missing
3. src/services/conversationService.ts — `transitionConversationStatus()` (lines 264-312) checks `conversation:status` (line 268), opens a transaction, re-reads the conversation scoped to the org (line 271), rejects with 404 if it is not in this org (lines 273-275), rejects with 400 if `allowedStatusTransitions[current]` does not include the target (lines 277-279)
4. src/repositories/conversationRepository.ts — `updateConversation()` (lines 156-178) runs `updateMany` with `where: { id, organizationId }`; the expected current status is **not** part of the `where`
5. src/services/conversationService.ts — the service keeps the `updateMany` result and throws `notFound("Conversation could not be updated.")` unless `updateResult.count` is exactly 1 (lines 281 and 294-296), so a write that matched no row never reaches the audit call
6. src/repositories/auditRepository.ts — `create()` records `conversation.status_changed` with `{ from, to }` inside the same transaction (service lines 298-308)
7. Returns 200 with `{ success: true }`

Request: Reassign a conversation
1. src/app/api/conversations/[conversationId]/assign/route.ts — `POST = withAuth(...)`; parses params and `assignConversationSchema` (`assigneeId` must be a cuid, `reason` 5-240 chars)
2. src/services/conversationService.ts — `assignConversation()` (lines 210-262) checks `conversation:assign`, then loads the conversation and the candidate assignee in parallel inside the transaction (lines 214-217)
3. src/repositories/userRepository.ts — `findAssignableById()` (lines 24-36) requires same org, `isActive: true`, and a role in `ORG_ADMIN | SUPPORT_LEAD | AGENT | BOT`; a viewer or a Beta user id returns `null` and the service answers 400 "The chosen assignee is not available in this organization."
4. src/repositories/conversationRepository.ts — `updateConversation()` sets `assignedToUserId`, then `createAssignmentEvent()` stores from/to/changedBy/reason
5. Returns 200 with `{ success: true }`

## Status code map

Every authenticated route funnels errors through `handleRouteError()` in [src/lib/http/responses.ts](../../src/lib/http/responses.ts):

| Thrown | Status | Body `error.code` | Typical source |
| --- | --- | --- | --- |
| `ZodError` | 400 | `VALIDATION_ERROR` (with `details: error.flatten()`) | any `schema.parse()` in a route or `parseJsonBody()` / `parseSearchParams()` (lines 16-27) |
| `badRequest()` | 400 | `BAD_REQUEST` | invalid JSON (request.ts line 16), illegal status move, reply to CLOSED, bad assignee |
| `unauthorized()` | 401 | `UNAUTHORIZED` | no or unknown session cookie; wrong login credentials |
| `forbidden()` | 403 | `FORBIDDEN` | `assertPermission()` |
| `notFound()` | 404 | `NOT_FOUND` | id not in the caller's organization; a status `updateMany` that changed no row |
| anything else | 500 | `INTERNAL_SERVER_ERROR` | Prisma connection errors, programming errors (lines 42-51) |

Zod failures surface as 400, not 500, in every route, because both the `withAuth` catch (withAuth.ts line 44) and the login route's own catch ([src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) line 32) call `handleRouteError()`, whose first branch is `instanceof ZodError`. The logout route has no try/catch; a database failure there would surface as Next's default 500 page rather than the JSON shape above.

A cross-tenant id returns **404**, not 403, by design: `findById()` simply finds nothing, so the service cannot distinguish "does not exist" from "belongs to another org", and neither can an attacker probing ids.

## Debugging scenarios

- **Symptom:** `POST /api/conversations/<id>/status` returns 400 "Cannot move a RESOLVED conversation to PENDING." **Where to look:** conversationService.ts lines 16-21. **Cause:** `RESOLVED -> PENDING` is not in the table. **Fix:** move to `OPEN` first, or add the edge deliberately and update [domain-model.md](./domain-model.md).
- **Symptom:** a valid-looking id returns 400 `VALIDATION_ERROR` with a `conversationId` field error. **Where to look:** `conversationIdParamsSchema` (conversationSchemas.ts lines 16-18). **Cause:** the id is not a cuid (for example a UUID pasted from another system). **Fix:** use the id Prisma generated; all ids here are `@default(cuid())`.
- **Symptom:** a reply fails with 400 `VALIDATION_ERROR` and the text box is now empty. **Where to look:** `postReplySchema` (body must be at least 5 characters after trim) and the form handler in [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) lines 211-218. **Cause:** `runAction()` in [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) lines 46-53 catches the error, so `await onReply(...)` resolves normally and `setReplyBody("")` runs anyway. **Fix:** have `runAction` rethrow or return a success flag and clear the draft only on success.
- **Symptom:** an Acme agent gets 404 for a conversation id copied from a teammate's screen. **Where to look:** the teammate's organization. **Cause:** the id belongs to Beta Logistics; tenant scoping turns it into "not found". **Fix:** none needed; this is the isolation working.
