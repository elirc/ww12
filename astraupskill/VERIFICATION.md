# Verification

This page lists the source and runtime evidence for the conversation status write-confirmation change. The production files are [conversationService.ts](../src/services/conversationService.ts) (guard at lines 294-296) and [conversationRepository.ts](../src/repositories/conversationRepository.ts) (unchanged; `updateConversation()` at lines 156-178). The service as it was before the change is preserved at [conversationService.ts.before](snapshots/src-services-conversationService.ts.before). Runtime coverage is [runtime-conversation-update-count.test.mjs](../tests/runtime-conversation-update-count.test.mjs), loaded through [load-typescript.mjs](../tests/helpers/load-typescript.mjs).

The recorded check, labelled `crud-b05-astra-runtime`, ran `node --experimental-vm-modules --test tests/runtime-conversation-update-count.test.mjs`. Its five tests cover: count-zero rejection with no audit; a successful count-one `OPEN -> PENDING` transition that keeps due dates and audits once; due-date clearing for `RESOLVED` and `CLOSED`; permission denial before the transaction, a missing record and an illegal `CLOSED -> OPEN` move; and update-error propagation with the original error object.

The test runs the real service code, permission matrix and error helpers, with stubbed transaction, repository and audit adapters. It does not run Prisma, HTTP or concurrent writers. The repository scopes by organization and id but does not compare the old status, so no optimistic-concurrency guarantee is claimed.

## Recorded execution

[evidence/results.json](evidence/results.json) records the command, a run on 2026-09-22 with exit code 0, `executedTests: 5` and `passed: true`, plus the limits above. It names a log file, `crud-b05-astra-runtime.log`, which is not committed to this repository. The run happened in a staging copy of the project, not in this checkout, and it was not repeated when these docs were last revised.
