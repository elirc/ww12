# Testing and debugging

The portable command is `node --experimental-vm-modules --test tests/runtime-conversation-update-count.test.mjs`. It loads actual [conversationService.ts](../src/services/conversationService.ts) through [load-typescript.mjs](../tests/helpers/load-typescript.mjs). Dependency doubles model the repository, transaction wrapper and audit adapter; the real permission policy and error helpers execute; they do not copy the service’s branch logic. The runtime label is root-maintained as `crud-b05-astra-runtime`.

Debug the zero-count case first. Capture repository arguments, return `{count:0}`, and assert the error identity or 404 code. Then assert one update attempt occurred and zero audit calls occurred. If audit appears, inspect whether it is called before the count guard. For success, return count one and inspect both the expected next status and the service’s success response. An update-error identity case should rethrow the same error object rather than wrapping it as a not-found response.

The five cases exercise permission denial, missing record, invalid closed transition, zero-count write, and successful write. Date payload assertions distinguish pending from resolved/closed behavior. The source does not claim that a mocked transaction executes real database semantics; the double is a contract boundary.

No live Prisma, HTTP route, or concurrency run occurred. A follow-up should use a real database to test whether an old-status predicate is needed for simultaneous transitions.
