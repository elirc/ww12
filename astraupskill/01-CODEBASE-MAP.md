# Codebase map

The transition path begins at [conversationService.ts](../src/services/conversationService.ts), where `transitionConversationStatus` receives context and an input containing conversationId and status. Permission checks happen before the transaction adapter is used. The service then reads through [conversationRepository.ts](../src/repositories/conversationRepository.ts), whose lookup filters by organizationId and id. A status guard rejects unsupported lifecycle moves. The repository update returns a count because it uses `updateMany`; the service now treats only exactly one row as success. [auditRepository.ts](../src/repositories/auditRepository.ts) is called after that check.

The runtime [runtime-conversation-update-count.test.mjs](../tests/runtime-conversation-update-count.test.mjs) loads actual service TypeScript using [load-typescript.mjs](../tests/helpers/load-typescript.mjs). Its doubles expose transaction identity, repository arguments, permission results, and audit calls. It does not replace the state machine. The evidence and results files are root-owned for this repair.

Trace table:

| stage | failure or success signal |
|---|---|
| permission | 403 and no transaction |
| organization lookup | 404 and no update |
| transition guard | 400 and no update |
| updateMany | count 0 means 404; count 1 continues |
| audit | exactly once after confirmed write |

The repository predicate scopes organization and ID but not prior status. That limitation matters when discussing concurrent edits.
