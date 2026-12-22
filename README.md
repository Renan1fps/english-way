# TeacherHub

Management tool for independent English teachers and their students. An npm workspaces monorepo,
TypeScript everywhere.

| Service  | Stack                           | Port | Location    |
| -------- | ------------------------------- | ---- | ----------- |
| API      | NestJS 11, TypeORM              | 3000 | `apps/api/` |
| Worker   | NestJS, pg-boss (same codebase) | -    | `apps/api/` |
| Web      | Next.js (App Router), Tailwind  | 3001 | `apps/web/` |
| Database | PostgreSQL 16                   | 5432 | Docker      |

## Prerequisites

- Node.js 22.12 or newer (`nvm use` reads `.nvmrc`)
- Docker with Compose

## Local setup

```bash
npm install                  # all workspaces, from the root
cp .env.example .env         # then fill in the secrets
docker compose up -d         # PostgreSQL 16
npm run migration:run -w apps/api
npm run start:dev -w apps/api   # API on http://localhost:3000/api/v1
npm run start:worker:dev -w apps/api   # worker, in another terminal
```

If port 5432 is already taken, set `POSTGRES_PORT` in `.env` and use the same port in
`DATABASE_URL` and `DATABASE_DIRECT_URL`.

The API reads `.env` from the repository root (or `apps/api/`) and refuses to start when a
required variable is missing or invalid. Variables already set in the environment win.

The optional services start only with their profile:

```bash
docker compose --profile storage up -d   # MinIO (S3), console on http://localhost:9001
docker compose --profile mail up -d      # Mailpit (email), inbox on http://localhost:8025
```

Stop everything with `docker compose --profile "*" down` (add `-v` to delete the data).

## Web app

```bash
cp apps/web/.env.example apps/web/.env.local   # optional: API_URL defaults to http://localhost:3000
npm run dev -w apps/web                        # http://localhost:3001
```

The browser calls the API through `/api/*`, which Next.js rewrites to `API_URL`, so session
cookies stay first-party. `next build` fixes that destination, so set `API_URL` when building for
a deploy.

The typeface, General Sans, is not in the repository: its [license](apps/web/src/app/fonts/FFL.txt)
allows self-hosting but not redistribution. `dev` and `build` download it from Fontshare into
`apps/web/src/app/fonts/` and verify each file's checksum, so **the first run of either needs access
to `cdn.fontshare.com`**, in CI and on the deploy host too. Later runs reuse the files.

The API client is typed from the OpenAPI document. After an endpoint changes, run
`npm run openapi:export -w apps/api` and then `npm run api:types -w apps/web`.

## Scripts

Run from the root. Except for `format`, each one runs in every workspace that defines it.

| Script                 | What it does                                   |
| ---------------------- | ---------------------------------------------- |
| `npm run lint`         | ESLint on the root files and on each workspace |
| `npm run typecheck`    | TypeScript type checking                       |
| `npm test`             | Unit and integration tests                     |
| `npm run test:unit`    | Unit tests only, no Docker                     |
| `npm run test:int`     | Integration tests, needs Docker                |
| `npm run build`        | Production build                               |
| `npm run format`       | Rewrites files with Prettier                   |
| `npm run format:check` | Fails if a file is not formatted (used by CI)  |

`CLAUDE.md`, `DESIGN.md`, `docs/` and `.claude/` are left out of Prettier (`.prettierignore`).

## API

Health check on `/api/v1/health`; Swagger UI on `/api/v1/docs` (not in production). Errors are
RFC 7807 `application/problem+json` with a stable `code`.

| Script (add `-w apps/api`)                                     | What it does                                |
| -------------------------------------------------------------- | ------------------------------------------- |
| `npm run openapi:export`                                       | Writes `apps/api/openapi.json`, no database |
| `npm run migration:generate -- src/database/migrations/<name>` | Migration from the entity changes           |
| `npm run migration:create -- src/database/migrations/<name>`   | Empty migration                             |
| `npm run migration:run` / `migration:revert`                   | Applies the pending ones / reverts the last |
| `npm run migration:check`                                      | Fails if entities and schema drift apart    |

Commit `openapi.json` after changing an endpoint or a DTO: the web app generates its types from it.

### Authentication

Every route needs the `th_session` cookie unless it is marked `@Public()`. With the default
`MAIL_DRIVER=console` nothing is sent: in development, the verification link is in the worker log.

Rate limits on `/api/v1/auth` are counted in memory, so each API instance has its own. The visitor
is the first `X-Forwarded-For` address, because behind the Vercel rewrite the proxy only sees
Vercel. Callers can forge it when they reach the API directly, so login and sign-up also have wider
ceilings on the address the proxy saw. The API must run behind exactly one reverse proxy.

## Background jobs

The worker consumes pg-boss queues and runs the cron schedules over `DATABASE_DIRECT_URL`; the API
only enqueues (`apps/api/src/common/jobs/`).

- Add the job name and its data to `JobPayloads` by declaration merging, and put
  `@JobHandler('<module>.<action>', options)` on a provider method. A name without a handler cannot
  be enqueued.
- `JobsService.enqueue(name, data, { tx })` stores the job only if the transaction commits.
  `singletonKey` keeps one waiting job per key, with the latest data.
- Handlers must be safe to run twice. `IdempotencyService.runIdempotent(key, work)` guards side
  effects such as emails.
- A cron job receives `scheduledFor`, the occurrence it stands for. Use it instead of the clock when
  a retry must compute the same thing.
- `/api/v1/health` reports `queue.lagSeconds`, and `degraded: true` above 10 minutes. It still
  answers 200, because restarting the API does not help a lagging worker.
- In tests, `runJob(app, name, data)` calls a handler directly and `RecordingJobsService` replaces
  `JobsService`.

## Email and notifications

Emails are sent by the worker, from the `notifications.send-email` job, with 3 retries. Without a
running worker they stay queued, so with `MAIL_DRIVER=console` run the worker too to see the links.
Send with `EmailQueue.enqueue(mail, { idempotencyKey, tx })`; the link is encrypted in the queue.
`MAIL_DRIVER=resend` needs `RESEND_API_KEY` and `MAIL_FROM`. `MAIL_DRIVER=mailpit` delivers to the
Mailpit inbox at `MAILPIT_URL`, outside production only.

The worker also emails lesson reminders (hourly, 23 to 24 hours ahead) and charge notices (on
creation, and daily at 09:00 in Brasília: 3 days before the due date, then 1 and 7 days after).
`GET /api/v1/teacher/share/...` returns the WhatsApp messages a teacher sends by hand.

## File storage

Materials are stored in S3-compatible storage (`apps/api/src/common/storage/`). The browser sends the
file straight to a presigned URL, so the API never receives it. URLs last 10 minutes, and files are
limited to 20 MB and to PDF, image, audio, docx and pptx types.

Locally, start MinIO and create the bucket once, then copy the `S3_*` values from `.env.example`:

```bash
docker compose --profile storage up -d
docker compose --profile storage exec minio mkdir /data/teacherhub
```

In production the bucket stays private and needs a CORS rule that allows `PUT` with the
`Content-Type` header from the web origin.

In tests, `InMemoryStorage` replaces `StorageService`.

## Docker image

The API and the worker share one image, built from the repository root.

```bash
docker build -f apps/api/Dockerfile -t teacherhub-api .
docker run --env-file .env teacherhub-api                       # API
docker run --env-file .env teacherhub-api node dist/worker.js   # worker
```

## Deploy

[DEPLOY.md](DEPLOY.md) (in Portuguese) is the step-by-step guide: API and worker on Railway, web on
Vercel, the dev environment, every variable and rollback. The variable templates are in `deploy/`.

## CI

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, `format:check`, `lint`,
`typecheck`, unit tests, integration tests, the migrations check and `build`, after a dependency
audit. Its `e2e` job runs the Playwright suite on pushes to `main` and nightly.

## Operations

[docs/operations.md](docs/operations.md) covers the E2E stack, alerts, Sentry, product metrics,
personal data (export, deletion, retention) and security.
