# Testing Rationale

The suite is four Vitest tests in four files under [src/test](../../src/test), selected by `include: ["src/test/**/*.test.ts"]` in [vitest.config.ts](../../vitest.config.ts) line 12, running in the `node` environment with the `@` alias mapped to `./src` (lines 5-9). No test touches a real database: every test either mocks `@/lib/db` or exercises a pure Zod schema.

A second, separate suite sits outside that glob: [tests/runtime-conversation-update-count.test.mjs](../../tests/runtime-conversation-update-count.test.mjs), five `node:test` cases for `transitionConversationStatus()`. `npm run test` does **not** run it; it runs with `node --experimental-vm-modules --test tests/runtime-conversation-update-count.test.mjs`. It is covered in its own section below.

**What was run during the documentation review.** This export ships without `node_modules`, so `npm run test` could not be executed and no claim is made here that the four Vitest tests pass. Instead, the dependency-free rules were copied into a scratch file and run with `node --test` on Node 22.16:

| Copied from | What was asserted | Result |
| --- | --- | --- |
| `allowedStatusTransitions` (conversationService.ts lines 16-21) | 8 legal edges, CLOSED terminal, no self-loops, RESOLVED cannot go to PENDING but can reopen | pass |
| `permissionMatrix` + `hasPermission()` (permissions.ts lines 10-27) | VIEWER holds exactly `inbox:view`, `contact:viewTimeline`, `cannedResponse:view`; AGENT cannot assign; BOT cannot create canned responses but can change status; PLATFORM_ADMIN passes every permission | pass |
| `getActiveDueAt()` + `getSlaState()` (slaPolicy.ts lines 10-40), with date-fns `differenceInMinutes` replaced by `Math.trunc(ms / 60000)` | first-response deadline wins; 15 min is AT_RISK, 16 is ON_TRACK, -1 is BREACHED; 30 s overdue is still AT_RISK; RESOLVED/CLOSED or no deadline is PAUSED; post-reply nulls read PAUSED | pass |

Total: 10 tests, 10 passed, 0 failed. These copies prove the rules as written; they do not prove the TypeScript files compile or that the Vitest suite is green.

## `rejects a viewer attempting to create a canned response with 403` — [src/test/auth-permissions.test.ts](../../src/test/auth-permissions.test.ts)
This is worth testing because route-level auth failures are the first place hidden UI-only security assumptions get exposed. A viewer being able to create canned responses would look like "just another template feature" during development, but in production it means a read-only seat can publish org-shared customer-facing content.

What it actually proves, read carefully: the test mocks **both** `getSessionFromToken` (lines 8-10) and the whole `cannedResponseService` (lines 12-17), and tells the mocked `create` to reject with `forbidden(...)` (line 34). So the real `assertPermission()` and the real `permissionMatrix` never run. What the test does prove is the plumbing: `withAuth()` accepts a resolved session, the body passes `createCannedResponseSchema`, the handler calls the service, and `handleRouteError()` turns an `AppError` with status 403 into an HTTP 403. If someone added `VIEWER` to `cannedResponse:create` in the matrix, this test would still pass. The matrix itself is covered only by the scratch `node --test` run described above.

What a more thorough suite would add: one integration test with a real seeded database session, one 401 test for a missing cookie, one regression test that an allowed role such as `SUPPORT_LEAD` still succeeds, and a unit test that calls the real `cannedResponseService.create()` with a viewer session and `@/lib/db` mocked, so the matrix is exercised.

## `rejects a malformed assignment payload before it reaches business logic` — [src/test/validation-boundary.test.ts](../../src/test/validation-boundary.test.ts)
This is worth testing because malformed ids tend to create misleading failures deeper in the stack. Catching the bad shape at the Zod boundary protects repository code from weird null cases and stops operators from seeing "not found" when the real issue is "bad request."
What a more thorough suite would add: API-route tests that assert the exact 400 JSON payload for multiple bad shapes, including empty reasons and missing body fields.

A precision note: the payload at lines 9-12 is wrong in **two** ways at once (`assigneeId: "not-a-cuid"` and `reason: "ok"`, which is under the 5-character minimum in [src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts) line 31). If the cuid rule were deleted, the test would still pass because of the short reason. Splitting it into one test per field, each asserting the field name in `error.flatten().fieldErrors`, makes it a real guard for each rule.

## `rejects an invalid CLOSED -> PENDING transition` — [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts)
This is worth testing because status transitions are where product rules quietly become data quality issues. If a closed thread can jump back into the wrong state, SLA calculations and downstream reporting stop representing how the team actually worked the ticket.
What a more thorough suite would add: a database-backed concurrency test around simultaneous updates. (Happy-path transitions and audit-log assertions now exist in the runtime suite described below, though not in Vitest.)

How the mocks make this possible: `@/lib/db` is replaced by an object whose `$transaction` just invokes the callback with `{}` (lines 7-11), and the three repositories are replaced by `vi.fn()`s. That is enough because the service never touches Prisma directly except through `$transaction`. The assertions at lines 72-73 (no `updateConversation`, no `auditCreate`) are the valuable part: they prove the guard runs before any write.

The concurrency test is not hypothetical. `transitionConversationStatus()` reads the status at [src/services/conversationService.ts](../../src/services/conversationService.ts) line 271 and writes at line 281 through `updateMany({ where: { id, organizationId } })` ([src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) lines 170-177). Prisma interactive transactions on PostgreSQL run at the database default isolation level (READ COMMITTED) unless told otherwise, and the read takes no row lock, so two requests that both start from `RESOLVED` (one to `OPEN`, one to `CLOSED`) can both pass the check; whichever commits last wins, which can leave a thread `OPEN` after it was `CLOSED`. The `updateResult.count !== 1` guard at lines 294-296 does not catch this: each racing `updateMany` still matches its one row by `{ id, organizationId }`, so both report `count: 1`. A mocked test cannot show this; it needs two real connections.

## Runtime suite — [tests/runtime-conversation-update-count.test.mjs](../../tests/runtime-conversation-update-count.test.mjs)
This file was added together with the write-confirmation guard in `transitionConversationStatus()` (lines 281 and 294-296). It does not use Vitest. [tests/helpers/load-typescript.mjs](../../tests/helpers/load-typescript.mjs) reads the real `src/services/conversationService.ts`, strips the types with `stripTypeScriptTypes` from `node:module`, and runs it in a `node:vm` context. Only `@/lib/db`, the three repositories and `date-fns` are replaced by stubs (test lines 11-20); `permissions.ts` and `errors.ts` run for real. Every stub records its call into a `calls` array and asserts that it received the same `tx` object, so the tests check call order and transaction identity.

| Test (line) | What it proves |
| --- | --- |
| zero-row status update returns real 404 before audit (23) | `{ count: 0 }` gives a 404 `NOT_FOUND`; calls are `tx`, `find`, `update` and no `audit` |
| successful pending transition preserves due dates and records scoped audit (26) | `OPEN -> PENDING` keeps both due dates and writes one audit row with `{ from: "OPEN", to: "PENDING" }` |
| resolved and closed transitions clear both SLA due dates (31) | `RESOLVED` and `CLOSED` send `null` for both due dates |
| real permission, missing row and illegal transition stop at their boundaries (34) | VIEWER gets 403 with no calls at all; a missing row gives 404 after `find`; `CLOSED -> OPEN` gives 400 after `find` |
| update failure preserves original error and skips audit (39) | an error thrown by `updateConversation` reaches the caller unchanged and no audit row is written |

Unlike the Vitest status test, this file exercises the real permission matrix. Its limits: no Prisma, SQL or rollback runs, and it cannot show the concurrency race above. It was not re-run for this documentation pass; the recorded run (5 tests, exit code 0) is in [astraupskill/evidence/results.json](../../astraupskill/evidence/results.json).

## `scopes inbox queries by organization id` — [src/test/tenant-isolation.test.ts](../../src/test/tenant-isolation.test.ts)
This is worth testing because the inbox is the highest-value leak target in the whole app. A single missing tenant filter on the main conversation query would expose another company's active support workload in one request.
What a more thorough suite would add: a database-backed integration test with two seeded organizations, plus equivalent scoping assertions for contact timelines and assignment lookups.

Limits of this test: it asserts only the top-level `where.organizationId` of `listInbox()` (lines 41-47). It would still pass if the nested `channelLinks.where.organizationId` filter (conversationRepository.ts lines 38-44) were deleted, and it says nothing about `findById()`, `updateConversation()` or `contactRepository.findTimeline()`. The mock object at lines 10-27 already stubs `findFirst` and `updateMany`, so extending the file to cover `findById()` and `updateConversation()` is cheap.

## Coverage map: risky behavior vs test

| Behavior | File:line | Covered by |
| --- | --- | --- |
| 401 when no cookie | withAuth.ts 31-36 | nothing |
| Session hash lookup and expiry delete | session.ts 49-67 | nothing |
| Viewer cannot create canned response | permissions.ts 18 | scratch `node --test` only (Vitest test mocks the service) |
| Agent cannot assign | permissions.ts 14 | scratch `node --test` only |
| Illegal status move rejected before writes | conversationService.ts 277-279 | conversation-status.test.ts, runtime suite |
| Status write that changed no row returns 404, no audit | conversationService.ts 294-296 | runtime suite only |
| Status audit row written once with `{ from, to }` | conversationService.ts 298-308 | runtime suite only |
| Concurrent status transitions | conversationService.ts 271-292, conversationRepository.ts 170-177 | nothing (needs real Postgres) |
| Reply to CLOSED rejected | conversationService.ts 124-126 | nothing |
| Cross-org assignee rejected | userRepository.ts 24-36, conversationService.ts 223-225 | nothing |
| Inbox org filter | conversationRepository.ts 23 | tenant-isolation.test.ts |
| Detail / timeline org filters | conversationRepository.ts 49-122, contactRepository.ts 15-73 | nothing |
| Zod error becomes 400 | responses.ts 16-27 | nothing directly (validation test only checks the schema throws) |
| SLA thresholds | slaPolicy.ts 25-39 | scratch `node --test` only |

## Exercise ladder

1. **Goal:** make the viewer test exercise the real matrix. **Check:** remove the `cannedResponseService` mock, mock `@/lib/db` instead (as conversation-status.test.ts does), and confirm the test still returns 403; then temporarily add `"VIEWER"` to `cannedResponse:create` and confirm it now fails.
2. **Goal:** add the missing 401 test. **Check:** a `NextRequest` with no `cookie` header to `GET` on [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts), with `getSessionFromToken` mocked to resolve `null`, returns 401 and the service mock is never called.
3. **Goal:** pin the 400 mapping. **Check:** POST an empty JSON object to the status route with a mocked session; status is 400 and `body.error.code === "VALIDATION_ERROR"`.
4. **Goal:** cover reply-to-CLOSED. **Check:** with `findById` returning `status: "CLOSED"`, `postReply()` rejects with "Closed conversations cannot receive new replies." and `createMessage` is not called.
5. **Goal (stretch, needs Postgres):** reproduce the status TOCTOU. **Check:** with two Prisma clients, fire `RESOLVED -> OPEN` and `RESOLVED -> CLOSED` concurrently many times; observe at least one run ending `OPEN` with two `status_changed` audit rows both claiming `from: "RESOLVED"`. Then add `status: conversation.status` to the `updateMany` `where` and confirm the anomaly disappears. The service already throws when `count !== 1` (conversationService.ts lines 294-296), so the losing request fails with that 404 and writes no audit row; decide whether a lost race should instead be a 400 (`badRequest()`) or a 409 (which needs a new helper in [src/lib/http/errors.ts](../../src/lib/http/errors.ts)) and change the error to match.
