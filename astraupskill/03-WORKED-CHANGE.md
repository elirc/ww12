# Worked change

The original service path called `conversationRepository.updateConversation(...)` and immediately appended an audit event. The repository uses `updateMany`, so the returned object is `{ count }`, not the conversation itself. The corrected shape in [conversationService.ts](../src/services/conversationService.ts) stores that result:

```ts
const result = await conversationRepository.updateConversation(...);
if (result.count !== 1) throw notFound("Conversation could not be updated.");
await auditRepository.create(...);
return { success: true };
```

The exact prior file is [the snapshot](snapshots/src-services-conversationService.ts.before). The important behavioral difference is ordering. With count zero, the service throws before audit. With count one, it returns the service DTO and records one audit entry. The runtime [test](../tests/runtime-conversation-update-count.test.mjs) also checks status-specific payloads: pending transitions retain due dates, while resolved or closed transitions clear them.

The repository [conversationRepository.ts](../src/repositories/conversationRepository.ts) still filters by organizationId and ID. The change does not add an old-status predicate, so it should not be described as a complete optimistic lock. A reviewer should inspect the update arguments and the audit’s after-status metadata separately. A response can be correct while an audit is wrong if the event runs before confirmation; this patch keeps the event downstream.
