# Architecture Overview

`src/app` owns route entry points. Examples: [src/app/api/inbox/route.ts](../../src/app/api/inbox/route.ts) starts the inbox request, [src/app/api/conversations/[conversationId]/status/route.ts](../../src/app/api/conversations/[conversationId]/status/route.ts) starts status updates, and [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx) is the protected page shell.

`src/components` owns UI composition. [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) orchestrates the workspace, [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) renders the canonical thread view, and [src/components/auth/login-form.tsx](../../src/components/auth/login-form.tsx) is the only place that submits credentials.

`src/hooks` owns browser-side data access. [src/hooks/useInbox.ts](../../src/hooks/useInbox.ts), [src/hooks/useConversationDetail.ts](../../src/hooks/useConversationDetail.ts), and [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) translate UI actions into REST calls while keeping business rules out of React components.

`src/lib` owns framework-agnostic boundaries. Auth lives in [src/lib/auth/session.ts](../../src/lib/auth/session.ts) and [src/lib/auth/permissions.ts](../../src/lib/auth/permissions.ts), middleware wrappers live in [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts), validation schemas live in [src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts), and transport helpers live in [src/lib/http/request.ts](../../src/lib/http/request.ts).

`src/services` owns business logic. [src/services/inboxService.ts](../../src/services/inboxService.ts) shapes list rows, [src/services/conversationService.ts](../../src/services/conversationService.ts) owns replies, notes, assignments, and status transitions, [src/services/contactService.ts](../../src/services/contactService.ts) builds the timeline, and [src/services/cannedResponseService.ts](../../src/services/cannedResponseService.ts) owns template creation rules.

`src/repositories` owns database access. [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) holds the highest-risk tenant-scoped queries, [src/repositories/contactRepository.ts](../../src/repositories/contactRepository.ts) loads cross-conversation history, and [src/repositories/auditRepository.ts](../../src/repositories/auditRepository.ts) keeps workflow mutations auditable.

`prisma` owns relational schema and seed data. [prisma/schema.prisma](../../prisma/schema.prisma) is the source of truth for entities and enums, while [prisma/seed.ts](../../prisma/seed.ts) creates the demo users, channels, conversations, and SLA examples the UI depends on. There is no `prisma/migrations` directory; the schema is applied with `prisma db push` (`prisma:push` in [package.json](../../package.json)).

## Layer map with the rule each layer must keep

| Layer | Folder | Owns | Must never | Example that keeps the rule |
| --- | --- | --- | --- | --- |
| Pages | `src/app/*/page.tsx` | server-side session gate and redirect | query business data directly | [src/app/inbox/page.tsx](../../src/app/inbox/page.tsx) lines 10-17 only resolve the session and hand `viewer` to the client |
| API routes | `src/app/api/**/route.ts` | transport: params, body, status code | contain business rules | [src/app/api/conversations/[conversationId]/status/route.ts](../../src/app/api/conversations/[conversationId]/status/route.ts) lines 13-22 are parse, call, return |
| Middleware | `src/lib/middleware` | 401, optional coarse role gate, error mapping | know about conversations | [src/lib/middleware/withAuth.ts](../../src/lib/middleware/withAuth.ts) lines 29-46 |
| Validation | `src/lib/validation` | shape of every input | look anything up in the database | [src/lib/validation/conversationSchemas.ts](../../src/lib/validation/conversationSchemas.ts) |
| Services | `src/services` | permission check, transaction, state rule, audit | parse HTTP | [src/services/conversationService.ts](../../src/services/conversationService.ts) lines 264-312 |
| Repositories | `src/repositories` | Prisma query shape and tenant filter | decide who is allowed | [src/repositories/conversationRepository.ts](../../src/repositories/conversationRepository.ts) lines 170-177 |
| Hooks | `src/hooks` | fetch, cache keys, invalidation | duplicate server rules | [src/hooks/useConversationActions.ts](../../src/hooks/useConversationActions.ts) lines 10-16 |
| Components | `src/components` | rendering and local form state | call `fetch` for domain data directly (login and logout are the two exceptions) | [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) |

The two exceptions in the last row are deliberate and visible: [src/components/auth/login-form.tsx](../../src/components/auth/login-form.tsx) line 16 and the sign-out button in [src/components/inbox/inbox-page-client.tsx](../../src/components/inbox/inbox-page-client.tsx) line 80 call `fetch` directly because they navigate with `window.location.href` afterward instead of updating the React Query cache.

## Dependency direction

```
page.tsx ──> lib/auth/session ──> repositories/sessionRepository ──> lib/db (Prisma)
route.ts ──> lib/middleware/withAuth ──> lib/auth/session
        ├──> lib/http/request + lib/validation/*
        └──> services/* ──> lib/auth/permissions
                        ├──> lib/sla/slaPolicy
                        └──> repositories/* ──> lib/db
components ──> hooks ──> fetch('/api/...')
```

Nothing under `src/repositories` imports from `src/services`, and nothing under `src/services` imports from `next/*`. You can confirm both with a grep: `grep -rn "from \"next" src/services src/repositories` returns nothing. That is what makes the services testable with only `@/lib/db` mocked, which is exactly what [src/test/conversation-status.test.ts](../../src/test/conversation-status.test.ts) lines 7-11 do.

## What is shared state and what is not

- **Database**: Postgres is the only durable store. There is no in-memory cache, queue, or session map; restarting the Next process loses nothing.
- **Prisma client**: [src/lib/db.ts](../../src/lib/db.ts) lines 7-15 reuse one client through `global.__prisma__` outside production so hot reload does not open a new connection pool on every edit.
- **Browser cache**: React Query in [src/components/providers/app-providers.tsx](../../src/components/providers/app-providers.tsx) uses `staleTime: 20_000` and `refetchOnWindowFocus: false`, so another operator's change is not visible for up to 20 seconds unless you mutate something yourself (which invalidates the inbox, detail and timeline keys).

## Exercises

1. **Goal:** locate every route that is *not* wrapped by `withAuth()`. **Check:** you should find exactly two, `src/app/api/auth/login/route.ts` and `src/app/api/auth/logout/route.ts`, and be able to say why each is safe unwrapped.
2. **Goal:** prove the "routes contain no business rules" claim. **Check:** open every `route.ts` under `src/app/api/conversations`; each `POST`/`GET` body should be 3-6 lines and contain no `if`.
3. **Goal:** find the one place the UI makes a domain decision. **Check:** [src/components/inbox/conversation-detail.tsx](../../src/components/inbox/conversation-detail.tsx) lines 35-43 filter canned responses by `openedViaChannel`; explain why that is presentation, not authorization.
4. **Goal:** confirm the coarse role gate is unused. **Check:** grep for `roles:` under `src/app`; there are no hits, so `ensureAnyRole()` in [src/lib/middleware/withRole.ts](../../src/lib/middleware/withRole.ts) is reachable only through an option no route passes.
