# Concepts: write confirmation and lifecycle state

A service that calls `updateMany` cannot infer success from the absence of an exception. Prisma can complete the operation with count zero when the organization and ID predicate matches nothing. If the caller audits anyway, the history claims a state change that never occurred. The correction makes count an explicit postcondition: zero is converted into the service’s not-found error, one yields the success response, and an unexpected count is not silently accepted.

This postcondition is separate from state-machine validation. `allowedStatusTransitions` decides whether a requested move is legal before persistence. It does not prove a row was changed. Authorization is earlier still: VIEWER receives 403 before transaction or repository work. Repository scope is another boundary: organization plus ID prevents cross-organization access, but the source does not compare old status in the update predicate.

| concern | responsible layer | evidence |
|---|---|---|
| permission | service guard | 403 case |
| lifecycle | status guard | closed 400 case |
| ownership | repository lookup | organization filter |
| write occurrence | update count | zero/one cases |
| audit truth | service ordering | no audit on zero |

The runtime therefore supports a narrow claim: confirmed status writes are audited. It does not prove optimistic concurrency, ABA detection, or protection against two writers using the same old snapshot. Those require a version or old-status predicate and a live persistence test.
