# TeacherHub

Management tool for independent English teachers and their students. An npm workspaces monorepo,
TypeScript everywhere.

| Service  | Stack                           | Port | Location    |
| -------- | ------------------------------- | ---- | ----------- |
| API      | NestJS 11, TypeORM              | 3000 | `apps/api/` |
| Worker   | NestJS, pg-boss (same codebase) | -    | `apps/api/` |
| Web      | Next.js (App Router), Tailwind  | 3001 | `apps/web/` |
| Database | PostgreSQL 16                   | 5432 | Docker      |

`apps/api` and `apps/web` are still placeholders.

## Prerequisites

- Node.js 22 or newer (`nvm use` reads `.nvmrc`)
- Docker with Compose

## Local setup

```bash
npm install                  # all workspaces, from the root
cp .env.example .env         # then fill in the secrets
docker compose up -d         # PostgreSQL 16
```

If port 5432 is already taken, set `POSTGRES_PORT` in `.env` and use the same port in
`DATABASE_URL` and `DATABASE_DIRECT_URL`.

The optional services start only with their profile:

```bash
docker compose --profile storage up -d   # MinIO (S3), console on http://localhost:9001
docker compose --profile mail up -d      # Mailpit (email), inbox on http://localhost:8025
```

Stop everything with `docker compose --profile "*" down` (add `-v` to delete the data).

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

## Docker image

The API and the worker share one image, built from the repository root. It builds once
`apps/api` has a `build` script.

```bash
docker build -f apps/api/Dockerfile -t teacherhub-api .
docker run teacherhub-api                       # API
docker run teacherhub-api node dist/worker.js   # worker
```

## CI

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, `format:check`, `lint`,
`typecheck`, unit tests, integration tests, the migrations check and `build`.
