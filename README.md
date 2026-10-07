# OmniInbox

Production-style omnichannel customer communications platform built with Next.js, TypeScript, PostgreSQL, Prisma, Tailwind, Zod, React Query, and REST APIs. The system treats `Conversation` as the primary aggregate so email, chat, SMS, and social DM events can share one thread, one assignee, one SLA view, and one contact timeline.

## Stack Choices

- Next.js App Router + React for a realistic corporate web app structure with server-rendered auth gates and client-side React Query data flows.
- TypeScript everywhere so the service layer, repository contracts, route payloads, and UI read models stay aligned.
- Prisma over Drizzle because the relational graph in [prisma/schema.prisma](./prisma/schema.prisma) is easier for a junior-to-mid engineer to read and reason about during code review.
- REST over tRPC because the explicit `route.ts -> Zod schema -> service -> repository` hop chain is easier to teach from and audit.
- Multi-tenancy is included because support platforms are naturally organization-scoped products; the tenant boundary is enforced in [src/repositories/conversationRepository.ts](./src/repositories/conversationRepository.ts) and [src/repositories/contactRepository.ts](./src/repositories/contactRepository.ts).

## Local Setup

1. Create a `.env` file. Note: this repository does **not** contain a `.env.example`, and the [.gitignore](./.gitignore) ignores every `.env*` file (line 34). The only variables the code reads are:
   - `DATABASE_URL` (required, read by [prisma/schema.prisma](./prisma/schema.prisma) line 7). For the bundled compose file use `postgresql://postgres:postgres@localhost:5432/omni_inbox`, which matches the `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` values in [docker-compose.yml](./docker-compose.yml) lines 6-8.
   - `SESSION_COOKIE_NAME` (optional, defaults to `omni_session` in [src/lib/config.ts](./src/lib/config.ts) line 1).
   - `NODE_ENV` (set by Next; controls the cookie `secure` flag and Prisma logging).
2. Install dependencies: `npm install` (the `postinstall` script in [package.json](./package.json) runs `prisma generate`).
3. Start Postgres: `docker compose up -d db` (Postgres 16 on host port 5432).
4. Push the Prisma schema: `npm run prisma:push` (there is no `prisma/migrations` folder; the project uses `db push`, not migrations).
5. Seed demo data: `npm run prisma:seed` (runs `tsx prisma/seed.ts`; it deletes every row in every table first, so do not point it at a database you care about).
6. Start the app: `npm run dev`, then open `http://localhost:3000`. The root page redirects to `/login` or `/inbox` depending on the session ([src/app/page.tsx](./src/app/page.tsx) line 12).

Other scripts: `npm run test` (Vitest, `src/test/**/*.test.ts` per [vitest.config.ts](./vitest.config.ts) line 12), `npm run lint`, `npm run build`. One more test file lives outside that glob and is **not** run by `npm run test`: [tests/runtime-conversation-update-count.test.mjs](./tests/runtime-conversation-update-count.test.mjs), which loads the real `conversationService.ts` through [tests/helpers/load-typescript.mjs](./tests/helpers/load-typescript.mjs) and runs with `node --experimental-vm-modules --test tests/runtime-conversation-update-count.test.mjs` (no `node_modules` needed; the loader uses `stripTypeScriptTypes` from `node:module`).

Demo logins are seeded in [prisma/seed.ts](./prisma/seed.ts) (all share the password `password123`, hashed with bcrypt cost 12 at seed line 22):

| Email | Org | Role | Useful for |
| --- | --- | --- | --- |
| `admin@acme.test` | Acme Support | `ORG_ADMIN` | everything inside Acme |
| `lead@acme.test` | Acme Support | `SUPPORT_LEAD` | reassigning threads (the only non-admin role with `conversation:assign`) |
| `agent@acme.test` | Acme Support | `AGENT` | replies, notes, status changes; gets 403 on assign |
| `viewer@acme.test` | Acme Support | `VIEWER` | read-only; gets 403 on every write |
| `bot@acme.test` | Acme Support | `BOT` | replies are stored with `authorKind: "BOT"` |
| `agent@beta.test` | Beta Logistics | `AGENT` | proving tenant isolation: this user must never see Acme threads |

The login form pre-fills `lead@acme.test` ([src/components/auth/login-form.tsx](./src/components/auth/login-form.tsx) lines 6-7). No user is seeded with `platformRole: PLATFORM_ADMIN`, so the platform-admin bypass in `hasPermission()` is never exercised by the demo data.

## What the seed gives you

- Acme has two contacts: Maya Patel (EMAIL + SMS + SOCIAL identities) with the "Contract renewal invoice" thread, which is the cross-channel example (inbound email, bot reply, inbound SMS, a lead's internal note, and a bot-to-human handoff chain), and Jordan Lee with a PENDING chat thread owned by the bot.
- Beta Logistics has one contact (Priya Chen) and one thread titled "Beta tenant thread that must never leak into Acme". If you ever see it while signed in as an Acme user, tenant scoping is broken.
- SLA deadlines are computed relative to seed time: the renewal thread's `firstResponseDueAt` is exactly "now" at seed time, so it shows `AT_RISK` for under a minute and then `BREACHED`; Jordan's chat thread is already 3.5 hours past its `nextResponseDueAt` and shows `BREACHED` immediately.
- `ChannelSlaPolicy` rows are seeded per channel, but no code under `src/` reads them (grep for `channelSlaPolicy` hits only the seed). Deadlines are never recalculated by the app; see [docs/architecture/domain-model.md](./docs/architecture/domain-model.md).

## How a request moves (one paragraph)

Every API route is a thin `route.ts` wrapped in `withAuth()` ([src/lib/middleware/withAuth.ts](./src/lib/middleware/withAuth.ts) line 25). The wrapper hashes the opaque session cookie, looks the hash up in the `Session` table, and returns 401 if nothing matches. The route then parses params and body through Zod, calls one service method, and the service calls `assertPermission()` before touching a repository. Repositories add `organizationId` to every tenant-owned query. Any thrown `ZodError` becomes a 400, any `AppError` becomes its own status, and anything else becomes a generic 500 in `handleRouteError()` ([src/lib/http/responses.ts](./src/lib/http/responses.ts) lines 15-52). The full walk-through with line numbers is in [docs/learning/flow-traces.md](./docs/learning/flow-traces.md).

## Known gaps worth knowing before you change anything

These were confirmed by reading the code; each one is explained with file and line references in [docs/learning/load-bearing-files.md](./docs/learning/load-bearing-files.md).

- There is no inbound-message API: the only way a `CONTACT`/`INBOUND` message exists is the seed. The app models outbound replies, notes, assignment and status only.
- Status transitions are checked against a snapshot read inside the transaction but written with an `updateMany` whose `where` does not include the expected current status, so two concurrent transitions can both pass the check. The service does now confirm the write (`updateResult.count !== 1` throws 404 before the audit row, [src/services/conversationService.ts](./src/services/conversationService.ts) lines 294-296), but both racing updates match one row each, so that guard does not stop the race.
- A user deactivated after logging in keeps working until the session expires (12 hours), because session lookup does not re-check `isActive`.
- The reply and handoff forms clear their text even when the request fails, because `runAction()` swallows the error.
- There are 4 Vitest tests plus 5 `node:test` cases in `tests/runtime-conversation-update-count.test.mjs`, and none touches a real database; see [docs/learning/testing-rationale.md](./docs/learning/testing-rationale.md).

## Where to start reading

If you have one hour: [docs/learning/guided-reading-path.md](./docs/learning/guided-reading-path.md) steps 1-4 and 9, then the reply trace in [docs/learning/flow-traces.md](./docs/learning/flow-traces.md). If you are about to change auth, read [docs/architecture/auth-and-permissions.md](./docs/architecture/auth-and-permissions.md) first. If you are about to change a status rule, read the TOCTOU note in [docs/learning/load-bearing-files.md](./docs/learning/load-bearing-files.md) first.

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
- [astraupskill/README.md](./astraupskill/README.md): a short course on the status-transition write-confirmation fix (the `count` guard), with a before snapshot, trace lab and practice exercises

## Verification status of these docs

The docs were re-checked against the source in this repository: every relative link resolves to a file that exists, and line numbers cite the current files (including `conversationService.ts`, whose lines after 293 moved down by 4 when the count guard was added). No `node_modules` exist in this export, so `npm run test`, `npm run lint` and `npm run build` were **not** re-run during the review. The pure rules (status transition table, permission matrix, SLA thresholds) were copied into a scratch `.mjs` file and exercised with `node --test` on Node 22.16: 10 tests, 10 passed. The runtime test file was not re-run for this pass; its recorded run (5 tests, exit code 0) is in [astraupskill/evidence/results.json](./astraupskill/evidence/results.json). Details are in [docs/learning/testing-rationale.md](./docs/learning/testing-rationale.md).
