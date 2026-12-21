---
name: test-automation
description: >-
  Write and organize automated tests for this project following its established
  conventions (Jest for the NestJS API, Vitest for the Next.js web app, Playwright for E2E). Use this
  skill WHENEVER you create or change application code that needs test coverage,
  or whenever the user asks to write, add, fix, or review tests — even if they
  don't mention Jest, Vitest, or Playwright by name. Triggers include: "add a
  test", "cover this with tests", "write a unit/integration/e2e test", "is this
  tested?", new functions/endpoints/components, bug fixes that need a regression
  test, or anything touching *.spec.ts, *.int-spec.ts, *.test.tsx or e2e/ files. This skill encodes where
  tests live, the tooling, the structure, and the coverage targets so new tests
  match the rest of the codebase instead of drifting.
---

# Test Automation

This skill is the contract for how tests are built in this project: where tests go,
which tools to reach for, how each test is structured, and the checks to run before you
consider a change "covered". It is the single source of truth for test conventions here.

The goal behind every rule below is the same: tests that someone can read in a few
seconds, trust to fail only for real reasons, and run in any order without surprises.

## Project layout — where tests go

Match the existing structure exactly; don't invent new folders.

| Kind        | Location                              | Runner / extension             | Notes |
| ----------- | ------------------------------------- | ------------------------------ | ----- |
| Unit (API)  | next to the code, `apps/api/src/**`   | Jest, `*.spec.ts`              | Pure domain logic and services with mocked dependencies |
| Integration | `apps/api/test/**`                    | Jest, `*.int-spec.ts`          | Real app and real PostgreSQL through Testcontainers |
| Web         | next to the code, `apps/web/src/**`   | Vitest, `*.test.ts(x)`         | Components and helpers, with Testing Library |
| E2E         | `apps/web/e2e/`                       | Playwright, `*.spec.ts`        | Main journeys through the real web app |

Vitest must exclude `e2e/**`, so Playwright specs never run under it.

## Tooling

- **Jest + ts-jest** runs the API tests, as two projects: `unit` and `int`.
- **jest-mock-extended** (`mock<T>()`) provides typed doubles for service dependencies.
  `jest.fn()` and `jest.spyOn()` are fine for simple cases. Do not add Sinon.
- **Testcontainers + Supertest** run integration tests against PostgreSQL 16.
- **Vitest + Testing Library** test the web app. Use `vi.fn()` for doubles there.
- **Playwright** drives the browser for E2E.

Use the shared harness in `apps/api/test/` (created by task_02) instead of building your
own: `createTestApp()`, `truncateAll()`, `FixedClock` and the `factories/` folder. Prefer the
project's fakes over ad hoc mocks: `InMemoryMailer`, `FakePaymentGateway`.

### Commands

```bash
npm test                                     # everything, unit + integration
npm run test:unit                            # fast loop, no Docker
npm run test:int                             # integration, needs Docker running
npm run test:unit -w apps/api -- --coverage  # API unit coverage
npm test -w apps/web                         # web tests
npx playwright test                          # E2E, run from apps/web
```

Integration tests start their own database container and boot the app in memory. They need
Docker, but not a running API or `docker compose`. E2E needs the API on
`http://localhost:3000` and the web app on `http://localhost:3001`. If something isn't
running, say so rather than rewriting the test.

## Conventions specific to this codebase

These are easy to get wrong because they differ from generic defaults:

- **Behavior descriptions in Portuguese**, phrased as expectations: `"Deve …"` for
  the happy path and `"Não deve …"` for rejections. This keeps test reports readable
  alongside the existing suite. (Code identifiers stay in English.)
- **`test`, never `it`.** Both work, but the codebase standardizes on `test`.
- **Jest globals are not imported; Vitest members are**:
  `import { expect, test } from "vitest";`
- **Data-driven cases use `test.each`** for families of valid/invalid inputs.
- **Time comes from `Clock`.** Tests use `FixedClock` and never depend on today's date.
- **Every new teacher or student endpoint has a cross-tenant test asserting 404.**
- **Assert the error `code`**, not only the status: errors are RFC 7807 problem+json with a
  stable `code`, such as `SLOT_UNAVAILABLE`.
- **Jobs are tested by calling the handler twice** and asserting a single effect.

## The rules, as a working checklist

Apply these while writing:

1. **Cover new code.** Any new or changed behavior gets tests in the same change.
2. **Right tools.** Jest for the API, Vitest for the web, Playwright for E2E.
3. **`test` over `it`.**
4. **Structure each test as Arrange / Act / Assert** (Given/When/Then). Keep the
   three phases visible so the intent reads top-to-bottom.
5. **Independent tests.** No shared mutable state between tests; each builds what it
   needs so it can run alone or in parallel.
6. **Common setup in `beforeEach`.** Especially initialization shared across a `describe`.
7. **Release resources.** Truncate tables between tests and close the app in `afterAll`.
8. **Repeatable.** Stub/mock anything non-deterministic or external (rates, clocks,
   network) so the test doesn't depend on data that can change.
9. **Right level** (see below).
10. **One behavior per test.** Avoid catch-all tests that assert many unrelated things.
11. **Assert clearly.** Every relevant field gets an explicit expectation — no vague checks.
12. **High, cost-effective coverage:** aim for **>80%** overall, and near 100% of
    branches in `domain/` folders (policies, recurrence, charges).

## Choosing the test level

Pick the cheapest level that actually exercises the risk:

- **Unit** — a single pure function or domain rule, no I/O. Fast, run by default.
  Example: `resolvePolicy` or `evaluateCancellation`.
- **Integration** — more than one layer collaborating (use case + repository + DB, or
  an HTTP endpoint end-to-end on the server). In this project these
  boot the full app with `createTestApp()` and assert the response and what was persisted.
- **E2E** — the complete flow through the real frontend, asserting what the user sees.
  Reserve for critical journeys; these are the slowest and most brittle.

Don't push logic up the pyramid: if a rule can be proven with a unit test, don't make
it an integration or E2E test.

## Before you finish

A change isn't "tested" until:

- New/changed behavior has tests at the appropriate level, including the failure cases.
- Tests follow the conventions above (location, `test`, Portuguese
  descriptions, AAA structure, clear assertions).
- The relevant suite passes — run `npm test` (and the Playwright suite for E2E).
- For risk-bearing changes, coverage stays at/above the targets.

If you skipped a level or couldn't run a suite (e.g., Docker wasn't running), say so
explicitly rather than implying full coverage.

## Reference

- [`references/examples.md`](references/examples.md) — templates for API unit (incl.
  `test.each` and doubles), integration, web and E2E tests, matching this project's
  style. Read it when scaffolding a new test file.
