# TeacherHub

Management tool for independent English teachers and their students. An npm workspaces monorepo,
TypeScript everywhere.

| Service  | Stack                           | Port | Location    |
| -------- | ------------------------------- | ---- | ----------- |
| API      | NestJS 11, TypeORM              | 3000 | `apps/api/` |
| Worker   | NestJS, pg-boss (same codebase) | -    | `apps/api/` |
| Web      | Next.js (App Router), Tailwind  | 3001 | `apps/web/` |
| Database | PostgreSQL 16                   | 5432 | Docker      |

The worker process arrives with the job infrastructure.

## Prerequisites

- Node.js 22 or newer (`nvm use` reads `.nvmrc`)
- Docker with Compose

## Local setup

```bash
npm install                  # all workspaces, from the root
cp .env.example .env         # then fill in the secrets
docker compose up -d         # PostgreSQL 16
npm run migration:run -w apps/api
npm run start:dev -w apps/api   # API on http://localhost:3000/api/v1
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
`MAIL_DRIVER=console` nothing is sent: in development, the verification link is in the API log.

Rate limits on `/api/v1/auth` are counted in memory, so each API instance has its own. The visitor
is the first `X-Forwarded-For` address, because behind the Vercel rewrite the proxy only sees
Vercel. Callers can forge it when they reach the API directly, so login and sign-up also have wider
ceilings on the address the proxy saw. The API must run behind exactly one reverse proxy.

## Docker image

The API and the worker share one image, built from the repository root.

```bash
docker build -f apps/api/Dockerfile -t teacherhub-api .
docker run --env-file .env teacherhub-api                       # API
docker run --env-file .env teacherhub-api node dist/worker.js   # worker (not there yet)
```

## CI

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, `format:check`, `lint`,
`typecheck`, unit tests, integration tests, the migrations check and `build`.
