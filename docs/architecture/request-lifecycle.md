# Request Lifecycle

Request: Load the inbox list for the signed-in user
1. src/app/api/inbox/route.ts — parses query-string filters with `inboxFiltersSchema` and hands the request to `withAuth()`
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
1. src/app/api/canned-responses/route.ts — receives the POST and parses `createCannedResponseSchema`
2. src/lib/middleware/withAuth.ts — verifies the session and passes the viewer session into the route
3. src/lib/validation/conversationSchemas.ts — rejects malformed template payloads before business logic runs
4. src/services/cannedResponseService.ts — `create()` calls `assertPermission(session, "cannedResponse:create")`
5. src/lib/auth/permissions.ts — throws `forbidden()` because `VIEWER` is not allowed in `permissionMatrix`
6. Returns 403 with `{ error: { code: "FORBIDDEN", ... } }`
