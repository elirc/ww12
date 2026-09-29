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
