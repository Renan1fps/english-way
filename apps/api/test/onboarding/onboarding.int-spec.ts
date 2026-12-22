import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, signIn, truncateAll } from '../utils';
import { seedTenant } from '../utils/seed-tenant';
import type { Tenant } from '../utils/seed-tenant';

const PATH = '/api/v1/teacher/onboarding';

let app: NestExpressApplication;
let dataSource: DataSource;
let other: Tenant;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp());
});

beforeEach(async () => {
  await truncateAll();
  // Another teacher with a contract and a linked student, which must never count.
  other = await seedTenant(app, dataSource);
});

afterAll(async () => {
  await app.close();
});

async function newTeacher() {
  const user = await createUser(dataSource);
  const { id: teacherId } = await createTeacher(dataSource, { userId: user.id });
  return { teacherId, agent: await signIn(app, user.email) };
}

test('Deve dizer que há contrato e aluno convidado quando existem', async () => {
  const response = await other.agent.get(PATH).expect(200);

  expect(response.body).toEqual({ hasContracts: true, hasInvites: true });
});

test('Não deve contar os contratos e convites de outro professor', async () => {
  const { teacherId, agent } = await newTeacher();
  await createStudent(dataSource, { teacherId });

  const response = await agent.get(PATH).expect(200);

  expect(response.body).toEqual({ hasContracts: false, hasInvites: false });
});

test('Deve contar um convite que ainda não foi aceito', async () => {
  const { teacherId, agent } = await newTeacher();
  const { id } = await createStudent(dataSource, { teacherId });
  await agent.post(`/api/v1/teacher/students/${id}/invite`).expect(201);

  const response = await agent.get(PATH).expect(200);

  expect(response.body).toEqual({ hasContracts: false, hasInvites: true });
});

test('Não deve responder a um aluno', async () => {
  const response = await other.studentAgent.get(PATH).expect(403);

  expect(response.body.code).toBe('NOT_A_TEACHER');
});
