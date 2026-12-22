import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import { DataSource } from 'typeorm';
import { defaultPolicy, PoliciesService } from '../../src/modules/policies';
import { PolicyRecord } from '../../src/modules/policies/entities/policy-record.entity';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, signIn, truncateAll } from '../utils';

const DEFAULT_URL = '/api/v1/teacher/policy';
const studentUrl = (id: string) => `/api/v1/teacher/students/${id}/policy`;
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const POLICY = {
  cancellationNoticeHours: 12,
  lateCancelCountsAsGiven: false,
  makeupsPerMonth: 2,
  makeupExpiryDays: 45,
  packCreditExpiryDays: 180,
};

let app: NestExpressApplication;
let dataSource: DataSource;
let agent: TestAgent;
let teacherId: string;
let studentId: string;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp());
});

beforeEach(async () => {
  await truncateAll();
  const user = await createUser(dataSource);
  teacherId = (await createTeacher(dataSource, { userId: user.id })).id;
  studentId = (await createStudent(dataSource, { teacherId })).id;
  agent = await signIn(app, user.email);
});

afterAll(async () => {
  await app.close();
});

const countRows = () => dataSource.getRepository(PolicyRecord).count();

describe('Política padrão do professor', () => {
  test('Deve devolver a política do sistema antes de o professor configurar', async () => {
    const response = await agent.get(DEFAULT_URL);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ...defaultPolicy(),
      isConfigured: false,
      explanations: expect.arrayContaining([
        'Cancelamentos com menos de 24h de antecedência contam como aula dada.',
      ]),
    });
    expect(await countRows()).toBe(0);
  });

  test('Deve salvar, atualizar e devolver a política em uma única linha', async () => {
    await agent.put(DEFAULT_URL).send(POLICY).expect(200);
    const changed = { ...POLICY, makeupsPerMonth: 0, packCreditExpiryDays: null };
    const saved = await agent.put(DEFAULT_URL).send(changed);
    const read = await agent.get(DEFAULT_URL);
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ ...changed, isConfigured: true });
    expect(read.body).toEqual(saved.body);
    expect(await countRows()).toBe(1);
  });

  test.each([
    { cancellationNoticeHours: 0, makeupsPerMonth: 31, makeupExpiryDays: 1 },
    { cancellationNoticeHours: 168, makeupExpiryDays: 365, packCreditExpiryDays: 730 },
  ])('Deve aceitar os limites %j', async (limits) => {
    const response = await agent.put(DEFAULT_URL).send({ ...POLICY, ...limits });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject(limits);
  });

  test.each([
    { cancellationNoticeHours: -1 },
    { cancellationNoticeHours: 169 },
    { cancellationNoticeHours: 1.5 },
    { cancellationNoticeHours: '24' },
    { cancellationNoticeHours: undefined },
    { lateCancelCountsAsGiven: 'yes' },
    { lateCancelCountsAsGiven: null },
    { makeupsPerMonth: 32 },
    { makeupExpiryDays: 0 },
    { makeupExpiryDays: 366 },
    { packCreditExpiryDays: 0 },
    { packCreditExpiryDays: 731 },
    { packCreditExpiryDays: undefined },
    { teacherId: MISSING_ID },
  ])('Não deve salvar a política com %o', async (change) => {
    const response = await agent.put(DEFAULT_URL).send({ ...POLICY, ...change });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(await countRows()).toBe(0);
  });

  test('Não deve aceitar no banco uma política padrão incompleta', async () => {
    const insert = dataSource.getRepository(PolicyRecord).insert({ teacherId, studentId: null });
    await expect(insert).rejects.toThrow('policies_default_complete_check');
  });

  test('Não deve misturar as políticas de professores diferentes', async () => {
    const other = await createUser(dataSource);
    await createTeacher(dataSource, { userId: other.id });
    await (await signIn(app, other.email)).put(DEFAULT_URL).send(POLICY).expect(200);
    const response = await agent.get(DEFAULT_URL);
    expect(response.body).toMatchObject({ ...defaultPolicy(), isConfigured: false });
  });
});

describe('Política do aluno', () => {
  test('Deve herdar a política padrão quando não há ajuste', async () => {
    await agent.put(DEFAULT_URL).send(POLICY).expect(200);
    const response = await agent.get(studentUrl(studentId));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      override: null,
      effective: POLICY,
      explanations: expect.any(Array),
    });
  });

  test('Deve aplicar o ajuste do aluno sobre a política padrão', async () => {
    await agent.put(DEFAULT_URL).send(POLICY).expect(200);
    const override = { cancellationNoticeHours: 48, lateCancelCountsAsGiven: true };
    const saved = await agent.put(studentUrl(studentId)).send(override);
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({
      override,
      effective: { ...POLICY, ...override },
      explanations: expect.arrayContaining([
        'Cancelamentos com menos de 48h de antecedência contam como aula dada.',
      ]),
    });
    expect((await agent.get(studentUrl(studentId))).body).toEqual(saved.body);
  });

  test('Deve substituir o ajuste anterior por inteiro', async () => {
    await agent.put(studentUrl(studentId)).send({ makeupsPerMonth: 5 }).expect(200);
    const response = await agent.put(studentUrl(studentId)).send({ makeupExpiryDays: 10 });
    expect(response.body.override).toEqual({ makeupExpiryDays: 10 });
    expect(response.body.effective.makeupsPerMonth).toBe(defaultPolicy().makeupsPerMonth);
    expect(await countRows()).toBe(1);
  });

  test.each([
    ['nulo, sem expiração', { packCreditExpiryDays: null }, null],
    ['ausente, herdado', {}, POLICY.packCreditExpiryDays],
  ])('Deve tratar o prazo do pacote %s', async (_case, override, expected) => {
    await agent.put(DEFAULT_URL).send(POLICY).expect(200);
    const response = await agent.put(studentUrl(studentId)).send(override);
    expect(response.body.override).toEqual(override);
    expect(response.body.effective.packCreditExpiryDays).toBe(expected);
  });

  test.each([
    { cancellationNoticeHours: 169 },
    { cancellationNoticeHours: null },
    { lateCancelCountsAsGiven: null },
    { makeupsPerMonth: -1 },
    { makeupExpiryDays: 366 },
    { packCreditExpiryDays: 731 },
    { studentId: MISSING_ID },
  ])('Não deve salvar o ajuste %j', async (body) => {
    const response = await agent.put(studentUrl(studentId)).send(body);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(await countRows()).toBe(0);
  });

  test('Deve remover o ajuste, mesmo repetindo a remoção, sem tocar no padrão', async () => {
    await agent.put(DEFAULT_URL).send(POLICY).expect(200);
    await agent.put(studentUrl(studentId)).send({ makeupsPerMonth: 5 }).expect(200);
    await agent.delete(studentUrl(studentId)).expect(204);
    await agent.delete(studentUrl(studentId)).expect(204);
    const response = await agent.get(studentUrl(studentId));
    expect(response.body).toMatchObject({ override: null, effective: POLICY });
    expect(await countRows()).toBe(1);
  });
});

describe('Isolamento entre professores', () => {
  test.each([
    ['get', undefined],
    ['put', { makeupsPerMonth: 9 }],
    ['delete', undefined],
  ] as const)(
    'Não deve permitir %s na política do aluno de outro professor',
    async (method, body) => {
      const foreign = await createStudent(dataSource);
      await dataSource.getRepository(PolicyRecord).insert({
        teacherId: foreign.teacherId,
        studentId: foreign.id,
        makeupsPerMonth: 3,
      });
      for (const id of [foreign.id, MISSING_ID, 'not-a-uuid']) {
        const response = await agent[method](studentUrl(id)).send(body);
        expect(response.status).toBe(404);
        expect(response.body.code).toBe('NOT_FOUND');
      }
      const rows = await dataSource.getRepository(PolicyRecord).find();
      expect(rows).toEqual([expect.objectContaining({ makeupsPerMonth: 3 })]);
    },
  );
});

describe('PoliciesService para outros módulos', () => {
  test('Deve devolver a política efetiva apenas para o próprio professor', async () => {
    await agent.put(studentUrl(studentId)).send({ makeupsPerMonth: 4 }).expect(200);
    const service = app.get(PoliciesService, { strict: false });
    expect(await service.getEffective(teacherId, studentId)).toEqual({
      ...defaultPolicy(),
      makeupsPerMonth: 4,
    });
    const other = await createTeacher(dataSource);
    await expect(service.getEffective(other.id, studentId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
