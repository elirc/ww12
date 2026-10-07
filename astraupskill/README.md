# Conversation transition course

This course follows `transitionConversationStatus()` in [conversationService.ts](../src/services/conversationService.ts) (lines 264-312). A caller supplies a conversation id and a target status. The service checks permission (line 268), loads the record scoped to the caller's organization (line 271), validates the lifecycle move against `allowedStatusTransitions` (lines 16-21, checked at 277-279), calls the repository (lines 281-292), and only then appends an audit event (lines 298-308).

The change this course teaches is small. The repository's `updateConversation()` uses `updateMany` and returns `{ count }`. The service now keeps that result and throws `notFound("Conversation could not be updated.")` unless `count === 1` (lines 294-296), so a write that matched no row cannot produce an audit row. The file as it was before the change is kept in [snapshots/src-services-conversationService.ts.before](snapshots/src-services-conversationService.ts.before).

The runtime evidence is [tests/runtime-conversation-update-count.test.mjs](../tests/runtime-conversation-update-count.test.mjs), five `node:test` cases that run the real service with stubbed database, repository and audit adapters:

1. a zero count returns 404 with no audit call (line 23);
2. `OPEN -> PENDING` succeeds, keeps both due dates and writes one audit row (line 26);
3. `RESOLVED` and `CLOSED` clear both due dates (line 31);
4. a VIEWER gets 403 before any transaction, a missing conversation gets 404, and `CLOSED -> OPEN` gets 400 (line 34);
5. an error thrown by the update reaches the caller unchanged, with no audit (line 39).

Read [conversationRepository.ts](../src/repositories/conversationRepository.ts) lines 170-177 to see the `where: { id, organizationId }` filter. It does not include the old status, so this change is a write-confirmation guard, not lost-update prevention. No live Prisma, HTTP or concurrent run took place.

Reading order: [01-CODEBASE-MAP.md](01-CODEBASE-MAP.md), [02-CONCEPTS.md](02-CONCEPTS.md), [03-WORKED-CHANGE.md](03-WORKED-CHANGE.md), [04-TESTING-AND-DEBUGGING.md](04-TESTING-AND-DEBUGGING.md), [05-PRACTICE.md](05-PRACTICE.md), [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md), [07-TRACE-LAB.md](07-TRACE-LAB.md), then [VERIFICATION.md](VERIFICATION.md). The exercises ask you to keep five things apart: authorization, lifecycle policy, persistence count, audit ordering and concurrency limits.
