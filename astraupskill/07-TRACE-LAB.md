# Trace lab

Open [conversationService.ts](../src/services/conversationService.ts) at `transitionConversationStatus()` (line 264) and [runtime-conversation-update-count.test.mjs](../tests/runtime-conversation-update-count.test.mjs) side by side. The test uses organization `org-1`, conversation `conv-1` and an `AGENT` session (test line 7).

**Trace 1: success to RESOLVED.** `assertPermission()` passes for the agent (line 268). `findById()` receives `org-1`, `conv-1` and the transaction object (line 271). The table allows `OPEN -> RESOLVED` (line 277). `updateConversation()` receives `status: "RESOLVED"` and `null` for both due dates (lines 281-292). A count of 1 passes the guard (lines 294-296), the audit stub receives `{ from, to }` (lines 298-308), and the service returns `{ success: true }`.

**Trace 2: zero count.** Every earlier step succeeds, but `updateMany` reports `count: 0`. The guard throws, the audit is skipped, and the caller sees 404. The lesson: "legal transition" does not mean "row changed".

| checkpoint | success | zero match |
|---|---|---|
| permission (268) | pass | pass |
| lookup (271) | row found | row found |
| transition (277) | accepted | accepted |
| update count (294) | 1 | 0 |
| audit (298) | once | none |
| response | `{ success: true }` | 404 `NOT_FOUND` |

**Trace 3: early stops.** Trace a VIEWER (403 at line 268, before the transaction) and a `CLOSED` conversation (400 at line 278, before the update) separately; both stop before `updateConversation()`.

**Trace 4: repository error.** When `updateConversation()` throws, follow the error object: it propagates unchanged rather than being relabelled as a missing conversation (test line 40).

**Check:** finally open [conversationRepository.ts](../src/repositories/conversationRepository.ts) lines 170-177 and mark where a concurrent writer could get in between the read at line 271 and the write at line 281. The `where` has no old-status comparison, so nothing stops it.
