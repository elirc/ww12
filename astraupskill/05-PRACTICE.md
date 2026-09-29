# Practice

Exercise one: predict the zero-count branch. The repository returns `{count:0}` after organization-scoped updateMany. What should the caller observe? List the error, audit count and whether a success object is returned.

Exercise two: construct a PENDING to RESOLVED input. Which fields should reach the repository? Predict both due-date values without looking at the assertions. Construct PENDING to an intermediate state next; due dates remain as existing values. Compare your prediction with the runtime argument assertions.

Exercise three: use a VIEWER context. Should the repository be queried? Identify the error and first permitted dependency call, if any. This is an authorization ordering exercise, not an ownership query test.

Exercise four: a CLOSED conversation is requested to move to OPEN. The lifecycle guard should return a 400-class validation error before update. Explain why this differs from count zero: one rejects an illegal requested state, the other reports a legal request that matched no row.

Exercise five: two writers read PENDING, then both request RESOLVED. Does count one for both prove serialization? No. The repository predicate lacks old status, so a version/status conditional update is required for that claim. Propose the predicate and test it against a real adapter.
