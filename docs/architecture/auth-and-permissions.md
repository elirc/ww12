# Auth And Permissions

Session creation starts in [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts). The request body is validated by `loginSchema` in [src/lib/validation/authSchemas.ts](../../src/lib/validation/authSchemas.ts), credentials are checked in `authService.login()` in [src/services/authService.ts](../../src/services/authService.ts), and the cookie-backed session record is created in `createUserSession()` in [src/lib/auth/session.ts](../../src/lib/auth/session.ts).

Session verification happens in two places depending on the request type. Page requests call `getSessionFromToken()` from [src/lib/auth/session.ts](../../src/lib/auth/session.ts) inside [src/app/page.tsx](../../src/app/page.tsx), [src/app/login/page.tsx](../../src/app/login/page.tsx), and [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx). API requests go through `withAuth()` in [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), which reads the cookie, resolves the session, and short-circuits with a 401 before the route handler runs.

Role-based access control is centralized in [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts). The `permissionMatrix` defines which organization roles can perform which product actions. Services call `assertPermission()` rather than ad hoc role checks. Example: [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) denies `cannedResponse:create` for viewers, while [src/services/conversationService.ts](../../src/services/conversationService.ts) checks `conversation:assign`, `conversation:reply`, `conversation:note`, and `conversation:status`.

Coarse route-level role guards can be added through `ensureAnyRole()` in [src/lib/middleware/withRole.ts](../../src/lib/middleware/withRole.ts), but the important enforcement in this codebase happens at the service boundary. That means even if a route is reused later, the business operation stays protected where it is easiest to review.

Multi-tenancy is first-class. Every session carries `organizationId` from [src/lib/auth/session.ts](../../src/lib/auth/session.ts), and every repository query touching tenant-owned data scopes by that organization id. Example locations:

- Inbox read is scoped in [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) `listInbox()` near the `where: { organizationId, ... }` clause.
- Conversation detail is scoped in [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) `findById()` near the `where: { id, organizationId }` clause and again inside nested message/note/history includes.
- Contact timeline is scoped in [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) `findTimeline()` at the top-level contact lookup and again in nested conversation/message/note queries.
- Assignee lookup is scoped in [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) `findAssignableById()` so one org cannot assign work to another org's users.

Platform-level permissions are separated from org-level permissions through the distinct `platformRole` and `organizationRole` fields in [prisma/schema.prisma](../../prisma/schema.prisma) `model User` and in the `SessionUser` type in [src/types/domain.ts](../../src/types/domain.ts). In this build, `PLATFORM_ADMIN` is allowed by `hasPermission()` in [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts), but the normal inbox routes still rely on org-scoped repositories because platform access should not bypass tenant filters by accident.

If you removed multi-tenancy later, the main code changes would be:

- Remove `organizationId` from `SessionUser` in [src/types/domain.ts](../../src/types/domain.ts)
- Remove org filters from repositories such as [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts)
- Collapse tenant-aware session creation in [src/lib/auth/session.ts](../../src/lib/auth/session.ts)

If you wanted to expand multi-tenancy beyond one-org-per-user, the likely next refactor would be replacing the direct `organizationId` on `User` in [prisma/schema.prisma](../../prisma/schema.prisma) with an `OrganizationMembership` table and resolving that membership during login in [src/services/authService.ts](../../src/services/authService.ts).
