import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import { DataSource } from 'typeorm';
import { StudentsService } from '../../src/modules/students';
import { LevelHistory } from '../../src/modules/students/entities/level-history.entity';
import { Student } from '../../src/modules/students/entities/student.entity';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, signIn, truncateAll } from '../utils';

const STUDENTS = '/api/v1/teacher/students';
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const CPF = '529.982.247-25';

let app: NestExpressApplication;
let dataSource: DataSource;
let agent: TestAgent;
let teacherId: string;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp());
});

beforeEach(async () => {
  await truncateAll();
  const user = await createUser(dataSource);
  teacherId = (await createTeacher(dataSource, { userId: user.id })).id;
  agent = await signIn(app, user.email);
});

afterAll(async () => {
  await app.close();
});

const stored = (id: string) => dataSource.getRepository(Student).findOneByOrFail({ id });

describe('Cadastro de alunos', () => {
  test('Deve criar um aluno apenas com o nome', async () => {
    const response = await agent.post(STUDENTS).send({ name: ' Bruno Lima ' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      name: 'Bruno Lima',
      email: null,
      phone: null,
      taxId: null,
      cefrLevel: null,
      goals: null,
      status: 'active',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect((await stored(response.body.id)).teacherId).toBe(teacherId);
  });

  test('Deve guardar o CPF cifrado e nunca devolvê-lo em claro', async () => {
    const created = await agent.post(STUDENTS).send({ name: 'Bruno', taxId: CPF });
    const { id } = created.body;
    const responses = [
      created,
      await agent.get(`${STUDENTS}/${id}`),
      await agent.get(STUDENTS),
      await agent.patch(`${STUDENTS}/${id}`).send({ goals: 'Viajar' }),
    ];
    for (const { body } of responses) {
      expect(JSON.stringify(body)).toContain('***.***.***-25');
      expect(JSON.stringify(body)).not.toMatch(/529\.?982\.?247|taxIdEncrypted/);
    }
    const { taxIdEncrypted } = await stored(id);
    expect(taxIdEncrypted).toMatch(/^v1:/);
    expect(taxIdEncrypted).not.toContain('52998224725');
  });

  test('Deve normalizar o telefone e guardar os demais campos', async () => {
    const response = await agent.post(STUDENTS).send({
      name: 'Bruno',
      email: 'bruno@example.com',
      phone: '(11) 98765-4321',
      cefrLevel: 'B1',
      goals: 'Entrevistas',
      status: 'paused',
    });
    expect(response.body).toMatchObject({
      email: 'bruno@example.com',
      phone: '+5511987654321',
      cefrLevel: 'B1',
      goals: 'Entrevistas',
      status: 'paused',
    });
  });

  test.each([
    {},
    { name: '   ' },
    { name: 'Bruno', email: 'bruno' },
    { name: 'Bruno', phone: '1234' },
    { name: 'Bruno', taxId: '111.111.111-11' },
    { name: 'Bruno', cefrLevel: 'D1' },
    { name: 'Bruno', status: 'deleted' },
    { name: 'Bruno', status: null },
    { name: 'Bruno', teacherId: MISSING_ID },
  ])('Não deve criar um aluno com %j', async (body) => {
    const response = await agent.post(STUDENTS).send(body);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(await dataSource.getRepository(Student).count()).toBe(0);
  });

  test('Não deve repetir o e-mail de outro aluno do mesmo professor', async () => {
    await createStudent(dataSource, { teacherId, email: 'bruno@example.com' });
    const response = await agent.post(STUDENTS).send({ name: 'B', email: 'BRUNO@example.com' });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('STUDENT_EMAIL_TAKEN');
  });

  test('Deve aceitar o mesmo e-mail em professores diferentes', async () => {
    await createStudent(dataSource, { email: 'bruno@example.com' });
    const response = await agent.post(STUDENTS).send({ name: 'B', email: 'bruno@example.com' });
    expect(response.status).toBe(201);
  });

  test('Deve aceitar vários alunos sem e-mail', async () => {
    await agent.post(STUDENTS).send({ name: 'Um', email: '' }).expect(201);
    await agent.post(STUDENTS).send({ name: 'Dois', email: null }).expect(201);
  });
});

describe('Consulta de alunos', () => {
  beforeEach(async () => {
    await createStudent(dataSource, { teacherId, name: 'Carla', email: 'carla@work.test' });
    await createStudent(dataSource, { teacherId, name: 'Bruno', status: 'archived' });
    await createStudent(dataSource, { teacherId, name: '100% Ana_Paula' });
    await createStudent(dataSource, { name: 'Carla de outro professor' });
  });

  test.each([
    ['', ['100% Ana_Paula', 'Bruno', 'Carla']],
    ['?status=archived', ['Bruno']],
    ['?status=active', ['100% Ana_Paula', 'Carla']],
    ['?q=CAR', ['Carla']],
    ['?q=work.test', ['Carla']],
    ['?q=%25', ['100% Ana_Paula']],
    ['?q=a_P', ['100% Ana_Paula']],
    ['?q=car&status=archived', []],
  ])('Deve listar os próprios alunos com "%s"', async (query, names) => {
    const response = await agent.get(`${STUDENTS}${query}`);
    expect(response.status).toBe(200);
    expect(response.body.map(({ name }: { name: string }) => name)).toEqual(names);
  });

  test('Não deve aceitar um status desconhecido no filtro', async () => {
    const response = await agent.get(`${STUDENTS}?status=deleted`);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });
});

describe('Edição de alunos', () => {
  test('Deve alterar apenas o que foi enviado e arquivar sem apagar', async () => {
    const student = await createStudent(dataSource, { teacherId, email: 'bruno@example.com' });
    const response = await agent.patch(`${STUDENTS}/${student.id}`).send({ status: 'archived' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      name: 'Bruno Lima',
      email: 'bruno@example.com',
      status: 'archived',
    });
    expect((await stored(student.id)).status).toBe('archived');
  });

  test('Deve limpar os campos opcionais com null', async () => {
    const created = await agent
      .post(STUDENTS)
      .send({ name: 'Bruno', email: 'b@example.com', taxId: CPF, cefrLevel: 'A2' });
    const response = await agent
      .patch(`${STUDENTS}/${created.body.id}`)
      .send({ email: null, taxId: '', cefrLevel: null });
    expect(response.body).toMatchObject({ email: null, taxId: null, cefrLevel: null });
    expect((await stored(created.body.id)).taxIdEncrypted).toBeNull();
  });

  test.each([{ name: null }, { name: '' }, { status: null }, { userId: MISSING_ID }])(
    'Não deve aceitar %j',
    async (body) => {
      const student = await createStudent(dataSource, { teacherId });
      const response = await agent.patch(`${STUDENTS}/${student.id}`).send(body);
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_FAILED');
    },
  );

  test('Não deve assumir o e-mail de outro aluno', async () => {
    await createStudent(dataSource, { teacherId, email: 'taken@example.com' });
    const student = await createStudent(dataSource, { teacherId });
    const response = await agent
      .patch(`${STUDENTS}/${student.id}`)
      .send({ email: 'taken@example.com' });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('STUDENT_EMAIL_TAKEN');
  });
});

describe('Histórico de nível', () => {
  test('Deve registrar o nível, atualizar o aluno e listar do mais recente', async () => {
    const { id } = await createStudent(dataSource, { teacherId });
    const first = await agent
      .post(`${STUDENTS}/${id}/levels`)
      .send({ cefrLevel: 'A2', assessedOn: '2026-10-01' });
    const second = await agent
      .post(`${STUDENTS}/${id}/levels`)
      .send({ cefrLevel: 'B1', assessedOn: '2027-01-15', note: 'Teste oral' });
    expect(first.status).toBe(201);
    expect(second.body).toEqual({
      id: expect.any(String),
      cefrLevel: 'B1',
      assessedOn: '2027-01-15',
      note: 'Teste oral',
    });
    expect((await stored(id)).cefrLevel).toBe('B1');
    const list = await agent.get(`${STUDENTS}/${id}/levels`);
    expect(list.body).toEqual([second.body, first.body]);
  });

  test.each([
    { cefrLevel: 'B1' },
    { assessedOn: '2027-01-15' },
    { cefrLevel: 'B1', assessedOn: '2027-02-30' },
    { cefrLevel: 'B1', assessedOn: '2027-01-15T10:00:00Z' },
  ])('Não deve registrar %j', async (body) => {
    const { id } = await createStudent(dataSource, { teacherId });
    const response = await agent.post(`${STUDENTS}/${id}/levels`).send(body);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });
});

describe('Isolamento entre professores', () => {
  const calls = [
    ['get', '', undefined],
    ['patch', '', { name: 'Invadido' }],
    ['get', '/levels', undefined],
    ['post', '/levels', { cefrLevel: 'C2', assessedOn: '2027-01-15' }],
  ] as const;

  test.each(calls)(
    'Não deve permitir %s%s no aluno de outro professor',
    async (method, suffix, body) => {
      const foreign = await createStudent(dataSource);
      for (const id of [foreign.id, MISSING_ID, 'not-a-uuid']) {
        const response = await agent[method](`${STUDENTS}/${id}${suffix}`).send(body);
        expect(response.status).toBe(404);
        expect(response.body.code).toBe('NOT_FOUND');
      }
      expect(await stored(foreign.id)).toMatchObject({ name: 'Bruno Lima', cefrLevel: null });
      expect(await dataSource.getRepository(LevelHistory).count()).toBe(0);
    },
  );
});

describe('StudentsService para outros módulos', () => {
  test('Deve resumir o aluno apenas para o próprio professor', async () => {
    const student = await createStudent(dataSource, { teacherId });
    const service = app.get(StudentsService, { strict: false });
    expect(await service.getForTeacher(teacherId, student.id)).toEqual({
      id: student.id,
      teacherId,
      userId: null,
      name: 'Bruno Lima',
      email: null,
      status: 'active',
    });
    const other = await createTeacher(dataSource);
    await expect(service.getForTeacher(other.id, student.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  test('Deve encontrar as matrículas de um usuário em todos os professores', async () => {
    const { id: userId } = await createUser(dataSource);
    const first = await createStudent(dataSource, { teacherId, userId });
    const second = await createStudent(dataSource, { userId });
    await createStudent(dataSource, { teacherId });
    const service = app.get(StudentsService, { strict: false });
    const found = await service.findByUser(userId);
    expect(found.map(({ id }) => id).sort()).toEqual([first.id, second.id].sort());
    expect(await service.findByUser('')).toEqual([]);
  });
});
