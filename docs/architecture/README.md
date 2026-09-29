# Architecture Overview

`src/app` owns route entry points. Examples: [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts) starts the inbox request, [src/app/api/conversations/[conversationId]/status/route.ts](../../src/app/api/conversations/[conversationId]/status/route.ts) starts status updates, and [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx) is the protected page shell.

`src/components` owns UI composition. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) orchestrates the workspace, [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) renders the canonical thread view, and [src/components/auth/login-form.tsx](../../src/components/auth/login-form.tsx) is the only place that submits credentials.

`src/hooks` owns browser-side data access. [src/hooks/useInbox.ts](../../src/hooks/useInbox.ts), [src/hooks/useConversationDetail.ts](../../src/hooks/useConversationDetail.ts), and [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) translate UI actions into REST calls while keeping business rules out of React components.

`src/lib` owns framework-agnostic boundaries. Auth lives in [src/lib/auth/session.ts](../../src/lib/auth/session.ts) and [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts), middleware wrappers live in [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), validation schemas live in [src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts), and transport helpers live in [src/lib/http/request.ts](../../src/lib/http/request.ts).

`src/services` owns business logic. [src/services/inboxService.ts](../../src/services/inboxService.ts) shapes list rows, [src/services/conversationService.ts](../../src/services/conversationService.ts) owns replies, notes, assignments, and status transitions, [src/services/contactService.ts](../../src/services/contactService.ts) builds the timeline, and [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) owns template creation rules.

`src/repositories` owns database access. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) holds the highest-risk tenant-scoped queries, [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) loads cross-conversation history, and [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts) keeps workflow mutations auditable.

`prisma` owns relational schema and seed data. [prisma/schema.prisma](../../prisma/schema.prisma) is the source of truth for entities and enums, while [prisma/seed.ts](../../prisma/seed.ts) creates the demo users, channels, conversations, and SLA examples the UI depends on.
