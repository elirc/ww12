# Testing and debugging

The command is `node --experimental-vm-modules --test tests/runtime-conversation-update-count.test.mjs`, run from the repository root. It is not part of `npm run test`, whose Vitest glob covers only `src/test/**/*.test.ts`. The test loads the real [conversationService.ts](../src/services/conversationService.ts) through [load-typescript.mjs](../tests/helpers/load-typescript.mjs), which strips types with `stripTypeScriptTypes` from `node:module` and evaluates the module in a `node:vm` context. Stubs replace `@/lib/db`, the three repositories and `date-fns` (test lines 11-20). The permission policy and error helpers run for real, and the stubs do not copy any of the service's branch logic. The recorded run is labelled `crud-b05-astra-runtime` in [evidence/results.json](evidence/results.json).

Debug the zero-count case first. Have the update stub return `{ count: 0 }`, then assert the 404 status and `NOT_FOUND` code, that exactly one update attempt happened, and that no audit call happened (test line 24). If an audit call appears, check whether `auditRepository.create()` runs before the count guard. For success, return count 1 and check the update payload, the `{ from, to }` audit details and the `{ success: true }` response (lines 27-29). When the update itself throws, the same error object must reach the caller, not a relabelled 404 (line 40).

The five tests cover:

| test (line) | cases |
|---|---|
| 23 | zero-count write: 404, no audit |
| 26 | successful `OPEN -> PENDING`: due dates kept, one audit row |
| 31 | `RESOLVED` and `CLOSED`: both due dates cleared |
| 34 | VIEWER 403 with no calls; missing conversation 404; `CLOSED -> OPEN` 400 |
| 39 | update error propagates unchanged, no audit |

The stubbed transaction just calls the callback; it does not give real database semantics. Treat it as a contract boundary.

No live Prisma, HTTP route or concurrency run took place. A follow-up should use a real database to show that, without an old-status condition, two simultaneous transitions both succeed.
