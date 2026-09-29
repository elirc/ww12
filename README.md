# OmniInbox

Production-style omnichannel customer communications platform built with Next.js, TypeScript, PostgreSQL, Prisma, Tailwind, Zod, React Query, and REST APIs. The system treats `Conversation` as the primary aggregate so email, chat, SMS, and social DM events can share one thread, one assignee, one SLA view, and one contact timeline.

## Stack Choices

- Next.js App Router + React for a realistic corporate web app structure with server-rendered auth gates and client-side React Query data flows.
- TypeScript everywhere so the service layer, repository contracts, route payloads, and UI read models stay aligned.
- Prisma over Drizzle because the relational graph in [prisma/schema.prisma](./prisma/schema.prisma) is easier for a junior-to-mid engineer to read and reason about during code review.
- REST over tRPC because the explicit `route.ts -> Zod schema -> service -> repository` hop chain is easier to teach from and audit.
- Multi-tenancy is included because support platforms are naturally organization-scoped products; the tenant boundary is enforced in [src/repositories/conversationRepository.ts](./src/repositories/conversationRepository.ts) and [src/repositories/contactRepository.ts](./src/repositories/contactRepository.ts).

## Local Setup

1. Copy `.env.example` to `.env`.
2. Start Postgres: `docker compose up -d db`
3. Push the Prisma schema: `npm run prisma:push`
4. Seed demo data: `npm run prisma:seed`
5. Start the app: `npm run dev`

Demo logins are seeded in [prisma/seed.ts](./prisma/seed.ts):

- `lead@acme.test` / `password123`
- `agent@acme.test` / `password123`
- `viewer@acme.test` / `password123`
- `bot@acme.test` / `password123`

## Architecture Docs

- [docs/architecture/README.md](./docs/architecture/README.md)
- [docs/architecture/domain-model.md](./docs/architecture/domain-model.md)
- [docs/architecture/auth-and-permissions.md](./docs/architecture/auth-and-permissions.md)
- [docs/architecture/request-lifecycle.md](./docs/architecture/request-lifecycle.md)

## Learning Docs

- [docs/learning/guided-reading-path.md](./docs/learning/guided-reading-path.md)
- [docs/learning/load-bearing-files.md](./docs/learning/load-bearing-files.md)
- [docs/learning/flow-traces.md](./docs/learning/flow-traces.md)
- [docs/learning/concepts-demonstrated.md](./docs/learning/concepts-demonstrated.md)
- [docs/learning/build-journal.md](./docs/learning/build-journal.md)
- [docs/learning/testing-rationale.md](./docs/learning/testing-rationale.md)
