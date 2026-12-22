import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { ProblemException } from '../../src/common/errors';
import { User } from '../../src/modules/auth/entities/user.entity';
import { TeacherAccess, TeachersService } from '../../src/modules/teachers';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, signIn, truncateAll } from '../utils';

const PROFILE = '/api/v1/teacher/profile';
const SIGN_UP = { email: 'ana@example.com', password: 'correct horse battery', name: 'Ana Souza' };

let app: NestExpressApplication;
let dataSource: DataSource;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp());
});

beforeEach(async () => {
  await truncateAll();
});

afterAll(async () => {
  await app.close();
});

async function signUp() {
  const agent = request.agent(app.getHttpServer());
  const response = await agent.post('/api/v1/auth/register').send(SIGN_UP);
  return { agent, response };
}

async function signInTeacher() {
  const user = await createUser(dataSource);
  const teacher = await createTeacher(dataSource, { userId: user.id });
  return { teacher, user, agent: await signIn(app, user.email) };
}

describe('Cadastro de professor', () => {
  test('Deve criar o professor com 14 dias de teste ao se cadastrar', async () => {
    const { response } = await signUp();
    expect(response.status).toBe(201);
    const teacher = await dataSource.getRepository(Teacher).findOneByOrFail({
      userId: response.body.id,
    });
    expect(teacher).toMatchObject({
      displayName: 'Ana Souza',
      phone: null,
      timezone: 'America/Sao_Paulo',
      subscriptionStatus: 'trialing',
      trialEndsAt: new Date('2027-01-29T12:00:00Z'),
      platformPaymentsEnabled: false,
    });
  });

  test('Deve informar o professor em /auth/me', async () => {
    const { agent } = await signUp();
    const response = await agent.get('/api/v1/auth/me');
    expect(response.body.teacher).toEqual({
      id: expect.any(String),
      displayName: 'Ana Souza',
      timezone: 'America/Sao_Paulo',
      subscriptionStatus: 'trialing',
      subscriptionPlan: null,
      trialEndsAt: '2027-01-29T12:00:00.000Z',
    });
  });

  test('Deve informar teacher nulo para quem não é professor', async () => {
    const user = await createUser(dataSource);
    const agent = await signIn(app, user.email);
    const response = await agent.get('/api/v1/auth/me');
    expect(response.body.teacher).toBeNull();
  });

  test('Não deve criar o usuário quando o professor não pode ser criado', async () => {
    await dataSource.query('ALTER TABLE teachers ADD CONSTRAINT reject_all CHECK (false)');
    try {
      const { response } = await signUp();
      expect(response.status).toBe(500);
      expect(await dataSource.getRepository(User).count()).toBe(0);
    } finally {
      await dataSource.query('ALTER TABLE teachers DROP CONSTRAINT reject_all');
    }
  });
});

describe('TeacherGuard', () => {
  test.each([
    ['get', PROFILE],
    ['patch', PROFILE],
    ['get', '/api/v1/teacher/students'],
    ['post', '/api/v1/teacher/students'],
    ['get', '/api/v1/teacher/students/0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11'],
    ['patch', '/api/v1/teacher/students/0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11'],
    ['get', '/api/v1/teacher/students/0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11/levels'],
    ['post', '/api/v1/teacher/students/0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11/levels'],
  ] as const)('Não deve permitir %s %s a quem não é professor', async (method, url) => {
    const user = await createUser(dataSource);
    const agent = await signIn(app, user.email);
    const response = await agent[method](url);
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('NOT_A_TEACHER');
  });

  test('Deve aplicar a política de acesso registrada', async () => {
    const { agent, teacher } = await signInTeacher();
    const access = app.get(TeacherAccess, { strict: false });
    access.use({
      assertAccess: ({ id }) => {
        throw new ProblemException(HttpStatus.FORBIDDEN, 'SUBSCRIPTION_CANCELED', id);
      },
    });
    try {
      const response = await agent.get(PROFILE);
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'SUBSCRIPTION_CANCELED', detail: teacher.id });
    } finally {
      access.use({ assertAccess: () => undefined });
    }
  });
});

describe('Perfil do professor', () => {
  test('Deve ler o próprio perfil, e não o de outro professor', async () => {
    await createTeacher(dataSource, { displayName: 'Outra pessoa' });
    const { agent, teacher } = await signInTeacher();
    const response = await agent.get(PROFILE);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: teacher.id,
      displayName: 'Marina Duarte',
      phone: null,
      timezone: 'America/Sao_Paulo',
      subscriptionStatus: 'trialing',
      subscriptionPlan: null,
      trialEndsAt: '2027-01-29T12:00:00.000Z',
    });
  });

  test('Deve atualizar apenas o próprio perfil, com o telefone normalizado', async () => {
    const other = await createTeacher(dataSource);
    const { agent } = await signInTeacher();
    const response = await agent
      .patch(PROFILE)
      .send({ displayName: '  Marina D. ', phone: '(11) 98765-4321', timezone: 'Europe/Lisbon' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      displayName: 'Marina D.',
      phone: '+5511987654321',
      timezone: 'Europe/Lisbon',
    });
    const untouched = await dataSource.getRepository(Teacher).findOneByOrFail({ id: other.id });
    expect(untouched).toMatchObject({ displayName: 'Marina Duarte', phone: null });
  });

  test('Deve manter o que não foi enviado e limpar o telefone vazio', async () => {
    const { agent } = await signInTeacher();
    await agent.patch(PROFILE).send({ phone: '11 98765-4321', timezone: 'Europe/Lisbon' });
    const response = await agent.patch(PROFILE).send({ phone: '' });
    expect(response.body).toMatchObject({ phone: null, timezone: 'Europe/Lisbon' });
    expect((await agent.patch(PROFILE).send({})).status).toBe(200);
  });

  test.each([
    { timezone: 'Mars/Olympus' },
    { timezone: null },
    { displayName: '  ' },
    { displayName: null },
    { phone: '123' },
    { subscriptionStatus: 'active' },
  ])('Não deve aceitar %j', async (body) => {
    const { agent } = await signInTeacher();
    const response = await agent.patch(PROFILE).send(body);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Deve informar o fuso do professor aos outros módulos', async () => {
    const teacher = await createTeacher(dataSource, { timezone: 'Europe/Lisbon' });
    const service = app.get(TeachersService, { strict: false });
    expect(await service.getTimezone(teacher.id)).toBe('Europe/Lisbon');
    await expect(service.getById(teacher.userId)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
