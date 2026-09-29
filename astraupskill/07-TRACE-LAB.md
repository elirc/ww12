# Trace lab

Trace a successful request with organization `org-a`, conversation `c1`, and next status RESOLVED. Permission receives the context and returns. The repository lookup receives org-a plus c1. The transition table accepts the move. The update call receives status RESOLVED and cleared due-date fields. A count of one allows the audit adapter to receive previous and next status, then the service returns the expected DTO.

Trace zero count next. All earlier steps can succeed, but updateMany returns zero. The count guard throws, audit is skipped, and the caller sees a not-found error. The important trace is that “legal transition” does not imply “row changed.”

| checkpoint | success | zero match |
|---|---|---|
| permission | pass | pass |
| lookup | existing | existing adapter result |
| transition | accepted | accepted |
| update count | 1 | 0 |
| audit | once | none |
| response | DTO | error |

Trace VIEWER and CLOSED separately: they stop earlier, before repository update. For an unexpected repository error, trace object identity; the same error should propagate rather than being relabeled as a missing conversation. Finally inspect the repository predicate and mark the point where a concurrent writer could intervene. The current source has no old-status compare there.
