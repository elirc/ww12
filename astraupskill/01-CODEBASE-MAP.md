# Codebase map

The transition path starts in [conversationService.ts](../src/services/conversationService.ts), where `transitionConversationStatus(session, { conversationId, status })` (lines 264-312) runs. `assertPermission(session, "conversation:status")` (line 268) runs before `prisma.$transaction` is opened. Inside the transaction the service reads through [conversationRepository.ts](../src/repositories/conversationRepository.ts) `findById()`, which filters by `organizationId` and id (line 271). The transition table (lines 16-21, checked at 277-279) rejects moves that are not allowed. `updateConversation()` (repository lines 156-178) uses `updateMany`, so it returns a count rather than a row; the service treats only exactly one changed row as success (lines 294-296). [auditRepository.ts](../src/repositories/auditRepository.ts) `create()` is called after that check (lines 298-308).

The runtime test [runtime-conversation-update-count.test.mjs](../tests/runtime-conversation-update-count.test.mjs) loads the real service TypeScript through [load-typescript.mjs](../tests/helpers/load-typescript.mjs). Its stubs (test lines 11-20) record the transaction object, the repository arguments and the audit calls. The permission matrix, the error helpers and the transition table are not stubbed; they run as written.

Trace table:

| stage | source lines | failure or success signal |
|---|---|---|
| permission | 268 | 403 and no transaction |
| organization-scoped lookup | 271-275 | 404 and no update |
| transition guard | 277-279 | 400 and no update |
| `updateMany` | 281-296 | count other than 1 means 404; count 1 continues |
| audit | 298-308 | exactly once, after the confirmed write |

The repository `where` (lines 170-177) scopes by organization and id but not by the previous status. That limit matters when two requests change the same conversation at the same time.
