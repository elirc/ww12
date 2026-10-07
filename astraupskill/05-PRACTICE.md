# Practice

Answer each exercise before opening [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md). Use [conversationService.ts](../src/services/conversationService.ts) lines 264-312 and [runtime-conversation-update-count.test.mjs](../tests/runtime-conversation-update-count.test.mjs) as your sources.

1. **Goal:** predict the zero-count branch. The repository returns `{ count: 0 }` from its organization-scoped `updateMany`. What does the caller observe? List the error, the number of audit calls, and whether a success object is returned. **Check:** compare with the assertions on test line 24.

2. **Goal:** predict the update payload. Build a `PENDING -> RESOLVED` request. Which fields reach the repository, and what are the two due-date values? Then do `PENDING -> OPEN`. **Check:** service lines 284-290 and test lines 28 and 32.

3. **Goal:** check authorization ordering. Use a VIEWER session. Is the repository queried? Name the error and the first dependency call, if any. This is about ordering, not ownership. **Check:** test line 35 asserts the recorded call list is empty.

4. **Goal:** tell a lifecycle rejection apart from a missing write. A `CLOSED` conversation is asked to move to `OPEN`. Which error comes back, and at which line? Explain how this differs from count 0. **Check:** lines 277-279 and test line 37.

5. **Goal:** state the concurrency limit honestly. Two writers both read `PENDING`, then both request `RESOLVED`. Does count 1 for both prove the writes were serialized? Propose the update condition that would make the second write return count 0. **Check:** the `where` in [conversationRepository.ts](../src/repositories/conversationRepository.ts) lines 170-177; your proposal must add something to it, and proving it works needs a real database.
