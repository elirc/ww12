# Domain Model

```mermaid
erDiagram
  Organization ||--o{ User : has
  Organization ||--o{ Contact : owns
  Organization ||--o{ Conversation : owns
  Organization ||--o{ CannedResponse : owns
  Organization ||--o{ ChannelSlaPolicy : configures
  Organization ||--o{ AuditLog : records
  User ||--o{ Session : authenticates
  Contact ||--o{ ContactIdentity : maps
  Contact ||--o{ Conversation : participates_in
  Contact ||--o{ ConversationMessage : sends
  Conversation ||--o{ ConversationIdentity : links
  Conversation ||--o{ ConversationMessage : contains
  Conversation ||--o{ InternalNote : contains
  Conversation ||--o{ ConversationAssignmentEvent : records
  User ||--o{ ConversationMessage : authors
  User ||--o{ InternalNote : authors
  User ||--o{ ConversationAssignmentEvent : changes
  User ||--o{ CannedResponse : creates
  ContactIdentity ||--o{ ConversationIdentity : joins
```

## Organization

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model Organization`
- Primary service owner: no dedicated service; organization context is enforced through [src/lib/auth/session.ts](../../src/lib/auth/session.ts) and repository filters such as [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts)

## User

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model User`
- Primary service owner: [src/services/authService.ts](../../src/services/authService.ts) `login()`

## Session

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model Session`
- Primary service owner: [src/lib/auth/session.ts](../../src/lib/auth/session.ts) `createUserSession()`, `getSessionFromToken()`, `destroySessionByToken()`

## Contact

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model Contact`
- Primary service owner: [src/services/contactService.ts](../../src/services/contactService.ts) `getTimeline()`

## ContactIdentity

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model ContactIdentity`
- Primary service owner: [src/services/contactService.ts](../../src/services/contactService.ts) `getTimeline()` and [src/services/conversationService.ts](../../src/services/conversationService.ts) `getConversationDetail()`

## Conversation

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model Conversation`
- Primary service owner: [src/services/conversationService.ts](../../src/services/conversationService.ts)

## ConversationIdentity

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model ConversationIdentity`
- Primary service owner: [src/services/conversationService.ts](../../src/services/conversationService.ts) `getConversationDetail()`

## ConversationMessage

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model ConversationMessage`
- Primary service owner: [src/services/conversationService.ts](../../src/services/conversationService.ts) `postReply()`

## InternalNote

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model InternalNote`
- Primary service owner: [src/services/conversationService.ts](../../src/services/conversationService.ts) `addNote()`

## ConversationAssignmentEvent

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model ConversationAssignmentEvent`
- Primary service owner: [src/services/conversationService.ts](../../src/services/conversationService.ts) `assignConversation()`

## CannedResponse

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model CannedResponse`
- Primary service owner: [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts)

## ChannelSlaPolicy

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model ChannelSlaPolicy`
- Primary service owner: SLA presentation is owned by [src/lib/sla/slaPolicy.ts](../../src/lib/sla/slaPolicy.ts) and consumed by [src/services/inboxService.ts](../../src/services/inboxService.ts)
- Important: no code under `src/` reads this table. It is written only by [prisma/seed.ts](../../prisma/seed.ts) (lines 28-35 and 43-48). `slaPolicy.ts` works purely from the `firstResponseDueAt` / `nextResponseDueAt` columns already stored on `Conversation`, and nothing in the app ever sets those columns to a new deadline. See "SLA lifecycle" below.

## AuditLog

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model AuditLog`
- Primary service owner: [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts) `create()` called from [src/services/conversationService.ts](../../src/services/conversationService.ts) and [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts)
- Actions written by the app: `conversation.reply_posted` (conversationService.ts line 163), `conversation.note_added` (line 200), `conversation.reassigned` (line 254), `conversation.status_changed` (line 304, written only after the update count check at lines 294-296), `canned_response.created` ([src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) line 59). The seed adds `seed.assignment` and `seed.sla`. Logins, logouts and permission denials are **not** audited. There is no API or UI that reads `AuditLog`.

## Conversation status machine

`allowedStatusTransitions` in [src/services/conversationService.ts](../../src/services/conversationService.ts) lines 16-21:

```
OPEN     -> PENDING | RESOLVED | CLOSED
PENDING  -> OPEN    | RESOLVED | CLOSED
RESOLVED -> OPEN    | CLOSED
CLOSED   -> (terminal)
```

Eight legal edges, no self-loops, `CLOSED` is terminal, and `RESOLVED -> PENDING` is deliberately absent (a resolved thread must be reopened first). Moving to `RESOLVED` or `CLOSED` nulls both due dates (lines 286-289). The table is exported on the service object (line 314) but the UI does not use it: [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) lines 282-296 render a button for every status and disable only the current one, so an operator can click an illegal target and get the server's 400 message. `postReply()` additionally refuses to reply to `CLOSED` threads (lines 124-126) but will reply to `RESOLVED` ones without reopening them.

## SLA lifecycle (what actually happens)

1. Deadlines are written only by the seed (`firstResponseDueAt` on the renewal and Beta threads, `nextResponseDueAt` on the chat thread).
2. `getSlaState()` ([src/lib/sla/slaPolicy.ts](../../src/lib/sla/slaPolicy.ts) lines 14-40) prefers `firstResponseDueAt` over `nextResponseDueAt` (line 11), returns `PAUSED` for `RESOLVED`/`CLOSED` or when neither date exists, `BREACHED` when the whole-minute difference is negative, `AT_RISK` at 15 minutes or less, otherwise `ON_TRACK`.
3. `postReply()` sets **both** due dates to `null` (conversationService.ts lines 150-151). There is no code path that later sets a new `nextResponseDueAt`, because there is no inbound-message endpoint.
4. Consequence: after the first agent reply, a thread reads `PAUSED` forever, including after `RESOLVED -> OPEN` (the nulls are carried forward at lines 286-289).

`differenceInMinutes` from date-fns truncates toward zero, so a deadline 30 seconds in the past still yields 0 minutes and reads `AT_RISK`, not `BREACHED`. This was checked by re-implementing the function with `Math.trunc` in a scratch `node --test` file (it passed); it was not run against the real date-fns package because this export has no `node_modules`.

## Fields that look important but are unused by the app

| Field | Written by | Read by |
| --- | --- | --- |
| `Conversation.lastInboundAt` | seed only | nothing in `src/` |
| `Conversation.lastOutboundAt` | `postReply()` line 148 | nothing in `src/` |
| `ConversationMessage.contactIdentityId` | seed only (outbound replies never set it) | nothing in `src/` |
| `ConversationAssignmentEvent.fromAssigneeId` / `toAssigneeId` | `assignConversation()` lines 240-241 | nothing; `mapConversationDetail()` hard-codes `fromAssigneeName: null` and `toAssigneeName: null` (lines 84-85) |
| `ChannelSlaPolicy.*` | seed only | nothing in `src/` |

## Invariants the schema enforces vs invariants only the code enforces

- Schema-enforced: one identity per `(organizationId, channel, externalId)` (schema line 151); one link per `(conversationId, contactIdentityId)` (line 197); one SLA policy per `(organizationId, channel)` (line 280); globally unique user email (line 85) and session token hash (line 110).
- Code-only: that a conversation, its contact and its messages share one `organizationId` (Postgres has no check that `Conversation.organizationId = Contact.organizationId`); that a reply's channel matches one of the conversation's linked identities (it is not checked at all; `postReplySchema` accepts any of the four channels); that status moves follow the table above.

## Exercises

1. **Goal:** make the SLA policies do something. **Check:** on `postReply()`, look up the `ChannelSlaPolicy` for the reply's channel and set `nextResponseDueAt = now + nextResponseMinutes` instead of `null`; the thread should show `ON_TRACK` after a reply instead of `PAUSED`.
2. **Goal:** populate the handoff names. **Check:** include the from/to users (or look them up) so the assignment history panel shows "Resolution Bot -> Owen Agent" for the seeded renewal thread.
3. **Goal:** reject replies on channels the contact has no identity for. **Check:** replying to Jordan's chat-only thread with `channel: "SMS"` returns 400.
