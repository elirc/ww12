# Worked change

Before the change, the service called `conversationRepository.updateConversation(...)` and went straight on to the audit event. The repository uses `updateMany`, so its return value is `{ count }`, not the conversation. The current [conversationService.ts](../src/services/conversationService.ts) keeps that result (line 281) and checks it (lines 294-296) before the audit (lines 298-308):

```ts
const updateResult = await conversationRepository.updateConversation(/* org, id, data, tx */);

if (updateResult.count !== 1) {
  throw notFound("Conversation could not be updated.");
}

await auditRepository.create(/* status_changed, { from, to } */, tx);
return { success: true };
```

The file before the change is [snapshots/src-services-conversationService.ts.before](snapshots/src-services-conversationService.ts.before); the whole diff is those two edits (assigning the result, and the four-line guard). What changes in behavior is ordering. With count 0 the service throws before the audit call. With count 1 it records one audit entry and returns `{ success: true }`. The runtime [test](../tests/runtime-conversation-update-count.test.mjs) also checks the update payload: `PENDING` keeps the existing due dates (line 28), while `RESOLVED` and `CLOSED` clear both (line 32).

[conversationRepository.ts](../src/repositories/conversationRepository.ts) still filters only by `organizationId` and id (lines 170-177). The change adds no old-status condition, so do not describe it as an optimistic lock. When reviewing, check the update arguments and the audit's `{ from, to }` details separately: a response can be correct while the audit is wrong if the audit runs before the write is confirmed. This patch keeps the audit after the check.

The other two mutations that call `updateConversation()`, `postReply()` (line 144) and `assignConversation()` (line 227), still ignore the returned count. Applying the same guard there is a natural follow-up.
