# Verification

This documentation describes the source and runtime evidence for the staged conversation status correction. The production files are [conversationService.ts](../src/services/conversationService.ts) and [conversationRepository.ts](../src/repositories/conversationRepository.ts). The exact original service is preserved at [conversationService.ts.before](snapshots/src-services-conversationService.ts.before). Runtime coverage is [runtime-conversation-update-count.test.mjs](../tests/runtime-conversation-update-count.test.mjs), using [load-typescript.mjs](../tests/helpers/load-typescript.mjs).

Root’s captured check uses the label `crud-b05-astra-runtime` and executes five service cases: successful count-one transition, count-zero rejection with no audit, update-error propagation, permission denial before transaction, and missing/inaccessible record behavior. It also checks pending date preservation, resolved/closed date clearing, expected update arguments, and error identity. The exact command and numeric result live in the root-owned checks/results files; this chapter intentionally does not edit them.

The evidence runs actual service code with explicit repository, transaction and audit adapters with actual permissions and errors. It does not run live Prisma, HTTP, or concurrent writers. The repository scopes organization and ID but does not compare old status, so no full optimistic-concurrency guarantee is claimed. Reviewers should use the runtime output, source snapshot, and check manifest together before delivery.

## Astra execution evidence

The captured focused production-source suite executed 5 tests: all passed, zero failed and zero skipped. Read the [captured output](evidence/crud-b05-astra-runtime.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
