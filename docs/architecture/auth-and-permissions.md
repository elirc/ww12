# Auth And Permissions

Session creation starts in [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts). The request body is validated by `loginSchema` in [src/lib/validation/authSchemas.ts](../../src/lib/validation/authSchemas.ts), credentials are checked in `authService.login()` in [src/services/authService.ts](../../src/services/authService.ts), and the cookie-backed session record is created in `createUserSession()` in [src/lib/auth/session.ts](../../src/lib/auth/session.ts).

Session verification happens in two places depending on the request type. Page requests call `getSessionFromToken()` from [src/lib/auth/session.ts](../../src/lib/auth/session.ts) inside [src/app/page.tsx](../../src/app/page.tsx), [src/app/login/page.tsx](../../src/app/login/page.tsx), and [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx). API requests go through `withAuth()` in [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), which reads the cookie, resolves the session, and short-circuits with a 401 before the route handler runs.

Role-based access control is centralized in [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts). The `permissionMatrix` defines which organization roles can perform which product actions. Services call `assertPermission()` rather than ad hoc role checks. Example: [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) denies `cannedResponse:create` for viewers, while [src/services/conversationService.ts](../../src/services/conversationService.ts) checks `conversation:assign`, `conversation:reply`, `conversation:note`, and `conversation:status`.

Coarse route-level role guards can be added through `ensureAnyRole()` in [src/lib/middleware/withRole.ts](../../src/lib/middleware/withRole.ts), but the important enforcement in this codebase happens at the service boundary. That means even if a route is reused later, the business operation stays protected where it is easiest to review.

Be precise about what is actually wired up today (verified by grep):

- `ensureAnyRole()` is called only from `withAuth()` at [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) line 39, and only when a route passes `{ roles: [...] }`. No route under `src/app/api` passes that option, so the coarse gate never runs.
- `ensurePermission()` ([src/lib/middleware/withRole.ts](../../src/lib/middleware/withRole.ts) lines 21-23) has no call sites at all.
- `requirePageSession()` ([src/lib/auth/session.ts](../../src/lib/auth/session.ts) lines 69-78) has no call sites; the three pages repeat the cookie read and call `getSessionFromToken()` directly.

None of that is a hole, because every service method calls `assertPermission()` as its first statement. It does mean the only authorization layer that exists is the service layer, so a new service method that forgets `assertPermission()` has no backstop.

Multi-tenancy is first-class. Every session carries `organizationId` from [src/lib/auth/session.ts](../../src/lib/auth/session.ts), and every repository query touching tenant-owned data scopes by that organization id. Example locations:

- Inbox read is scoped in [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) `listInbox()` near the `where: { organizationId, ... }` clause.
- Conversation detail is scoped in [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) `findById()` near the `where: { id, organizationId }` clause and again inside nested message/note/history includes.
- Contact timeline is scoped in [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) `findTimeline()` at the top-level contact lookup and again in nested conversation/message/note queries.
- Assignee lookup is scoped in [src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) `findAssignableById()` so one org cannot assign work to another org's users.
- One nested include is *not* separately filtered: `identities` inside `contactRepository.findTimeline()` ([src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) lines 23-25) has an `orderBy` but no `where: { organizationId }`, unlike the equivalent include in `conversationRepository.findById()` (lines 59-65). It is safe today because the parent contact is already org-filtered and identities belong to exactly one contact, but it breaks the "filter every nested include" convention the rest of the file follows.
- Two repository reads are intentionally unscoped: `userRepository.findActiveByEmail()` (login happens before an org is known; `User.email` is globally `@unique`) and `sessionRepository.findByTokenHash()` (the token hash is the lookup key).

Platform-level permissions are separated from org-level permissions through the distinct `platformRole` and `organizationRole` fields in [prisma/schema.prisma](../../prisma/schema.prisma) `model User` and in the `SessionUser` type in [src/types/domain.ts](../../src/types/domain.ts). In this build, `PLATFORM_ADMIN` is allowed by `hasPermission()` in [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts), but the normal inbox routes still rely on org-scoped repositories because platform access should not bypass tenant filters by accident.

If you removed multi-tenancy later, the main code changes would be:

- Remove `organizationId` from `SessionUser` in [src/types/domain.ts](../../src/types/domain.ts)
- Remove org filters from repositories such as [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts)
- Collapse tenant-aware session creation in [src/lib/auth/session.ts](../../src/lib/auth/session.ts)

If you wanted to expand multi-tenancy beyond one-org-per-user, the likely next refactor would be replacing the direct `organizationId` on `User` in [prisma/schema.prisma](../../prisma/schema.prisma) with an `OrganizationMembership` table and resolving that membership during login in [src/services/authService.ts](../../src/services/authService.ts).

## The session cookie, precisely

| Property | Value | Where |
| --- | --- | --- |
| Token | 32 random bytes, hex encoded (64 chars) | [src/lib/auth/session.ts](../../src/lib/auth/session.ts) line 35 |
| Stored form | SHA-256 hex of the token, `Session.tokenHash` is `@unique` | session.ts lines 15-17, [prisma/schema.prisma](../../prisma/schema.prisma) line 110 |
| Lifetime | 12 hours, absolute (no sliding refresh) | [src/lib/config.ts](../../src/lib/config.ts) line 2, session.ts line 37 |
| Cookie flags | `httpOnly`, `sameSite: "lax"`, `secure` only in production, `path: "/"` | [src/app/api/auth/login/route.ts](../../src/app/api/auth/login/route.ts) lines 20-28 |
| Expiry cleanup | lazy: an expired row is deleted the next time someone presents its token | session.ts lines 61-64 |
| Logout | deletes the row by hash, then overwrites the cookie with an expired empty value | [src/app/api/auth/logout/route.ts](../../src/app/api/auth/logout/route.ts) lines 13-25 |

Why this is not forgeable: the cookie carries no claims. Role and organization come from the `Session` row joined to `User` in `sessionRepository.findByTokenHash()` ([src/repositories/sessionRepository.ts](../../src/repositories/sessionRepository.ts) lines 21-28). A request with no cookie, or with a cookie whose hash matches no row, gets `null` from `getSessionFromToken()` and a 401 from `withAuth()` (withAuth.ts lines 31-36). There is no header, query string or default-user fallback anywhere in `src/`; `grep -rn "headers.get" src` returns nothing.

## Verified weaknesses

These are confirmed by reading the code. None is exploitable cross-tenant; they are correctness and lifecycle gaps.

1. **Deactivated users keep their sessions.** `toSessionUser()` ([src/lib/auth/session.ts](../../src/lib/auth/session.ts) lines 19-32) only checks that the joined user has an `organizationRole`. It does not check `user.isActive`. `findActiveByEmail()` ([src/repositories/userRepository.ts](../../src/repositories/userRepository.ts) lines 15-22) blocks a *new* login for an inactive user, but an existing cookie stays valid for up to 12 hours. Fix: add `!sessionRecord.user.isActive` to the null check at line 20, or delete the user's sessions when deactivating.
2. **Session organization is frozen at login.** `toSessionUser()` takes `organizationId` from the session row (line 26), not from the user row, while `organizationRole` comes from the user row (line 30). If a user is moved between organizations, the old session keeps the old org id combined with whatever role the user now holds. Fix: compare `sessionRecord.organizationId` with `sessionRecord.user.organizationId` and treat a mismatch as no session.
3. **No session rotation or cap.** Each login creates a new row ([src/services/authService.ts](../../src/services/authService.ts) line 27); nothing deletes the user's older sessions. Logging in ten times gives ten valid cookies.
4. **Platform admin must still belong to an org.** `authService.login()` rejects any user without `organizationId` and `organizationRole` (line 16), and `toSessionUser()` rejects one without `organizationRole`. So a pure platform operator cannot log in; a `PLATFORM_ADMIN` is always also an org member whose repository reads stay scoped to that org.
5. **Validation runs before authorization for writes.** In [src/app/api/canned-responses/route.ts](../../src/app/api/canned-responses/route.ts) lines 18-21, `parseJsonBody()` runs before `cannedResponseService.create()` checks permission. A viewer who sends a malformed body gets **400**, not 403. That is harmless but surprises people writing tests.

## Role-by-permission matrix (from `permissionMatrix`, permissions.ts lines 10-19)

| Permission | ORG_ADMIN | SUPPORT_LEAD | AGENT | VIEWER | BOT |
| --- | --- | --- | --- | --- | --- |
| `inbox:view` | yes | yes | yes | yes | yes |
| `conversation:reply` | yes | yes | yes | no | yes |
| `conversation:note` | yes | yes | yes | no | yes |
| `conversation:assign` | yes | yes | no | no | no |
| `conversation:status` | yes | yes | yes | no | yes |
| `contact:viewTimeline` | yes | yes | yes | yes | yes |
| `cannedResponse:view` | yes | yes | yes | yes | yes |
| `cannedResponse:create` | yes | yes | yes | no | no |

`getConversationDetail()` reuses `inbox:view` (conversationService.ts line 97) rather than having its own permission. The matrix above was checked by copying `permissionMatrix` and `hasPermission()` into a scratch file and running `node --test` (see [docs/learning/testing-rationale.md](../learning/testing-rationale.md)); the VIEWER row, the AGENT-cannot-assign cell and the PLATFORM_ADMIN bypass all passed.

## Debugging scenarios

- **Symptom:** every API call returns 401 right after a successful login. **Where to look:** the `Set-Cookie` header on the login response and [src/lib/config.ts](../../src/lib/config.ts) line 1. **Cause:** the app runs with `NODE_ENV=production` over plain `http://`, so the cookie has `secure: true` and the browser refuses to send it; or `SESSION_COOKIE_NAME` differs between the process that set the cookie and the one reading it. **Fix:** serve over HTTPS in production builds, or run `next dev` locally; keep the env var consistent.
- **Symptom:** a user you just deactivated is still replying to customers. **Where to look:** `toSessionUser()` in session.ts lines 19-32. **Cause:** weakness 1 above. **Fix:** check `isActive` during session resolution or delete their `Session` rows.
- **Symptom:** an agent gets 403 "Role AGENT cannot perform conversation:assign." **Where to look:** permissions.ts line 14. **Cause:** working as designed; only `ORG_ADMIN` and `SUPPORT_LEAD` may reassign. **Fix:** sign in as `lead@acme.test`, or change the matrix and update the table above.
- **Symptom:** a test expecting 403 for a viewer gets 400. **Where to look:** the route's call order. **Cause:** weakness 5. **Fix:** send a body that passes `createCannedResponseSchema` so the request reaches the permission check.

## Exercises

1. **Goal:** prove the cookie is opaque. **Check:** in the database, `SELECT "tokenHash" FROM "Session"` shows 64-character hex strings that never equal the cookie value; hashing the cookie value with SHA-256 reproduces one of them.
2. **Goal:** close weakness 1 with a one-line change. **Check:** after the change, setting `isActive = false` for `agent@acme.test` makes their next `GET /api/inbox` return 401 without logging out.
3. **Goal:** add a new permission `conversation:close` that only leads may use for the `CLOSED` target status. **Check:** the `Permission` union in [src/types/domain.ts](../../src/types/domain.ts) lines 21-29 and the matrix both change, TypeScript fails until both do, and an agent's `CLOSED` transition returns 403 while `RESOLVED` still succeeds.
4. **Goal:** wire up the coarse role gate on one route. **Check:** pass `{ roles: ["ORG_ADMIN", "SUPPORT_LEAD"] }` as the second argument to `withAuth()` on the assign route; an agent now gets the "cannot access this route" message from withRole.ts line 17 instead of the service's message.
