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

## AuditLog

- Schema/model file: [prisma/schema.prisma](../../prisma/schema.prisma) `model AuditLog`
- Primary service owner: [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts) `create()` called from [src/services/conversationService.ts](../../src/services/conversationService.ts) and [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts)
