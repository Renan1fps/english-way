# Test Templates

Scaffolds matching this project's conventions. Adjust names and paths; keep the structure,
the `test` keyword, and the Portuguese `Deve…/Não deve…` descriptions. Helpers come from
task_02 and entities from later tasks: check their real names and paths before using them.

## API unit test (`apps/api/src/modules/policies/domain/policy.spec.ts`)

Pure domain logic, no I/O. Jest globals are not imported.

```ts
import { evaluateCancellation, type Policy } from './policy';

const policy: Policy = {
  cancellationNoticeHours: 24,
  lateCancelCountsAsGiven: true,
  makeupsPerMonth: 1,
  makeupExpiryDays: 30,
  packCreditExpiryDays: null,
};
const lessonStartsAt = new Date('2027-01-20T17:00:00Z');

test('Deve conceder reposição quando o aluno cancela no limite do prazo', () => {
  // Arrange
  const canceledAt = new Date('2027-01-19T17:00:00Z');
  // Act
  const outcome = evaluateCancellation({
    policy, lessonStartsAt, canceledAt, canceledBy: 'student', makeupsGrantedThisMonth: 0,
  });
  // Assert
  expect(outcome).toEqual({ kind: 'on_time', grantsMakeup: true, refundsPackCredit: true });
});
```

### Data-driven cases with `test.each`

```ts
test.each([
  ['um segundo depois do prazo', '2027-01-19T17:00:01Z'],
  ['depois do início da aula', '2027-01-20T17:05:00Z'],
])('Não deve conceder reposição quando o aluno cancela %s', (_case, canceledAt) => {
  const outcome = evaluateCancellation({
    policy, lessonStartsAt, canceledAt: new Date(canceledAt), canceledBy: 'student',
    makeupsGrantedThisMonth: 0,
  });
  expect(outcome).toEqual({ kind: 'late', countsAsGiven: true });
});
```

## API unit test with doubles

```ts
import { mock } from 'jest-mock-extended';

test('Deve enviar o convite uma única vez', async () => {
  const mailer = mock<Mailer>();
  const service = new InvitesService(mailer);
  await service.send({ email: 'ana@example.com' });
  expect(mailer.send).toHaveBeenCalledTimes(1);
  expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ana@example.com' }));
});
```

## API integration test (`apps/api/test/students/students.int-spec.ts`)

Boots the full app against a PostgreSQL container. Each test builds its own data. Use one
Supertest agent per user, since the agent keeps that user's session cookie.

```ts
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, truncateAll } from '../utils';

describe('Alunos do professor', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await app.close();
  });

  async function registerTeacher(email: string) {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/register')
      .send({ email, password: 'asdQWE123!', name: 'Bianca' })
      .expect(201);
    return agent;
  }

  test('Deve cadastrar um aluno', async () => {
    const teacher = await registerTeacher('bianca@example.com');
    const response = await teacher.post('/api/v1/teacher/students').send({ name: 'Marina Duarte' });
    expect(response.status).toBe(201);
    expect(response.body.name).toBe('Marina Duarte');
  });

  test('Não deve mostrar o aluno de outro professor', async () => {
    const owner = await registerTeacher('bianca@example.com');
    const other = await registerTeacher('carlos@example.com');
    const created = await owner.post('/api/v1/teacher/students').send({ name: 'Marina Duarte' });
    const response = await other.get(`/api/v1/teacher/students/${created.body.id}`);
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });
});
```

## Web test (`apps/web/src/components/correction.test.tsx`)

```tsx
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Correction } from './correction';

test('Deve mostrar a frase corrigida', () => {
  render(<Correction wrong="I have 32 years." right="I am 32 years old." />);
  expect(screen.getByText('I am 32 years old.')).toBeDefined();
});
```

## E2E test (`apps/web/e2e/login.spec.ts`)

Find elements by role and label, as a user would, never by CSS class. Set `baseURL` to
`http://localhost:3001` in the Playwright config.

```ts
import { expect, test } from '@playwright/test';

test('Não deve entrar com a senha errada', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill('bianca@example.com');
  await page.getByLabel('Senha').fill('senha-errada');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});
```
