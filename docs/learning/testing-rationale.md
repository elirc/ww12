# Testing Rationale

## `rejects a viewer attempting to create a canned response with 403` — [src/test/auth-permissions.test.ts](../../src/test/auth-permissions.test.ts)
This is worth testing because route-level auth failures are the first place hidden UI-only security assumptions get exposed. A viewer being able to create canned responses would look like "just another template feature" during development, but in production it means a read-only seat can publish org-shared customer-facing content.
What a more thorough suite would add: one integration test with a real seeded database session, one 401 test for a missing cookie, and one regression test that an allowed role such as `SUPPORT_LEAD` still succeeds.

## `rejects a malformed assignment payload before it reaches business logic` — [src/test/validation-boundary.test.ts](../../src/test/validation-boundary.test.ts)
This is worth testing because malformed ids tend to create misleading failures deeper in the stack. Catching the bad shape at the Zod boundary protects repository code from weird null cases and stops operators from seeing "not found" when the real issue is "bad request."
What a more thorough suite would add: API-route tests that assert the exact 400 JSON payload for multiple bad shapes, including empty reasons and missing body fields.

## `rejects an invalid CLOSED -> PENDING transition` — [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts)
This is worth testing because status transitions are where product rules quietly become data quality issues. If a closed thread can jump back into the wrong state, SLA calculations and downstream reporting stop representing how the team actually worked the ticket.
What a more thorough suite would add: happy-path transition tests, audit-log assertions, and a database-backed concurrency test around simultaneous updates.

## `scopes inbox queries by organization id` — [src/test/tenant-isolation.test.ts](../../src/test/tenant-isolation.test.ts)
This is worth testing because the inbox is the highest-value leak target in the whole app. A single missing tenant filter on the main conversation query would expose another company's active support workload in one request.
What a more thorough suite would add: a database-backed integration test with two seeded organizations, plus equivalent scoping assertions for contact timelines and assignment lookups.
