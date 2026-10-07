# Concepts: write confirmation and lifecycle state

A service that calls `updateMany` cannot infer success from the absence of an exception. Prisma completes the call with `count: 0` when the organization and id filter matches nothing. If the caller audits anyway, the history claims a state change that never happened. The fix in [conversationService.ts](../src/services/conversationService.ts) lines 294-296 makes the count an explicit postcondition: any value other than 1 (zero, or an unexpected larger number) becomes the service's `notFound()` error, and only 1 continues to the audit and the `{ success: true }` response.

This postcondition is separate from state-machine validation. `allowedStatusTransitions` (lines 16-21) decides whether a requested move is legal before anything is written; it does not prove a row changed. Authorization comes earlier still: a VIEWER gets 403 from `assertPermission()` (line 268) before any transaction or repository call. Repository scope is another boundary: organization plus id prevents cross-organization access, but the update filter in [conversationRepository.ts](../src/repositories/conversationRepository.ts) lines 170-177 does not compare the old status.

| concern | responsible layer | evidence in the runtime test |
|---|---|---|
| permission | service guard, line 268 | VIEWER case, 403 and no calls (line 35) |
| lifecycle | transition table, lines 277-279 | `CLOSED -> OPEN` case, 400 (line 37) |
| ownership | repository lookup | `findById` and `updateConversation` stubs assert `org-1` (lines 15-16) |
| write occurrence | update count, lines 294-296 | zero-count case (line 24) |
| audit truth | ordering, audit at lines 298-308 | no `audit` call on zero count |

The runtime test therefore supports a narrow claim: status changes are audited only after a confirmed write. It does not prove optimistic concurrency or protection against two writers acting on the same old snapshot. That needs a version or old-status condition in the update and a test against a live database.
