# CLAUDE.md

TeacherHub: management tool for independent English teachers and their students.
npm-workspaces monorepo, TypeScript everywhere.

## Projects & Ports

| Service  | Stack                             | Port | Location    |
| -------- | --------------------------------- | ---- | ----------- |
| API      | NestJS 11, TypeORM                | 3000 | `apps/api/` |
| Worker   | NestJS, pg-boss (same codebase)   | -    | `apps/api/` |
| Web      | Next.js (App Router), Tailwind    | 3001 | `apps/web/` |
| Database | PostgreSQL 16                     | 5432 | Docker      |

The web app runs on **3001** because Next.js defaults to 3000, which the API uses.
Environment variables are listed in `.env.example`; never commit real secrets.

## Plan

The spec, architecture decisions and tasks live in `.compozy/tasks/teacherhub/`
(local only, git-ignored). If they disagree with this file, the TechSpec and ADRs win.
The project is built task by task: a path or script described here may not exist until
its task lands (task_01 root and Docker, task_02 API, task_03 web).

## Architecture

- **NestJS is the only API.** Do not create backend logic in Next.js Route Handlers or
  Server Actions. The web app calls the API through `/api/*` rewrites, with a client
  typed from the OpenAPI document.
- **Module boundaries:** each context lives in `apps/api/src/modules/<context>/`. Import
  another module only through its `index.ts`, never its repositories.
- **Pure domain:** files under `domain/` import nothing from `@nestjs/*` or `typeorm`.
- **Tenancy:** every query on teacher-owned data is scoped by `teacherId`. Another
  tenant's ID returns 404, never 403.
- **Database:** `synchronize: false`; every schema change is an explicit migration. Money
  is stored in integer cents (BRL).
- **Time:** inject `Clock` in services and jobs; never call `new Date()` or `Date.now()`.
- **UI:** mobile-first, with copy in Portuguese (pt-BR).

## Install & Run

```bash
npm install                            # all workspaces, from the root
docker compose up -d                   # local PostgreSQL
npm run migration:run -w apps/api      # apply migrations

npm run start:dev -w apps/api          # API on :3000
npm run dev -w apps/web -- -p 3001     # web on :3001
```

## Checks

Run before calling any change done:

```bash
npm run lint
npm run typecheck
npm test                               # unit + integration
npm run test:unit                      # fast loop, no Docker
npm run test:int                       # needs Docker (Testcontainers)
```

## Test Automation

> **MANDATORY:** Every code change ships with its tests. Before writing or editing code,
> load the **`test-automation` skill**
> ([.claude/skills/test-automation/](.claude/skills/test-automation/SKILL.md)) and follow it.

In short:

- **API:** Jest + ts-jest. Unit tests sit next to the code (`*.spec.ts`); integration
  tests go in `apps/api/test/` (`*.int-spec.ts`) and use Testcontainers and Supertest.
- **Web:** Vitest + Testing Library. End-to-end tests use Playwright, in `apps/web/e2e/`.
- Pure domain code aims for near 100% branch coverage.
- Every new teacher or student endpoint has a cross-tenant test asserting 404.

## Design

> **MANDATORY:** Before creating or changing any UI in `apps/web/`, read
> [DESIGN.md](DESIGN.md) and load the **`impeccable`** skill. For animations and
> gestures, also load **`emil-design-eng`**. Before finishing, run impeccable's
> `critique` on the screens you changed and fix what it finds.

- DESIGN.md wins over any skill's own taste. Do not invent colors, fonts or radii; if a
  token is missing, add it there first.
- Tailwind and shadcn/ui are the base, restyled with the DESIGN.md tokens. Do not ship
  shadcn's default look.
- If a skill is not available in the session, say so in your report instead of silently
  skipping it, and still follow DESIGN.md.

## Coding Standards

> **MANDATORY:** Whenever ANY application code is created or changed in this project, the
> **`code-standards` skill** MUST be loaded — without exception. This applies to every
> code change: new files, new functions, new endpoints, new components, bug fixes,
> refactors, or any other modification to application code under `apps/`.
> Before writing or editing code, load
> [.claude/skills/code-standards/](.claude/skills/code-standards/SKILL.md) and follow it.
> If you are about to touch code and have not loaded the skill, STOP and load it first.

This project ships a **`code-standards` skill** that defines how code is written and
structured. Whenever you write, refactor, or review application code — or the user asks
to clean up, simplify, or review code for style — use the skill in
[.claude/skills/code-standards/](.claude/skills/code-standards/SKILL.md); it is the
reference for method length, parameters, variable scope, error handling, comments, magic
numbers, nesting, and ternaries. Claude loads it automatically when a task touches code.
