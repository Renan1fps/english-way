import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import type { DataSource, DeepPartial } from 'typeorm';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import { InMemoryStorage, StorageService } from '../../src/common/storage';
import { Charge } from '../../src/modules/billing/entities/charge.entity';
import { CreditEntry } from '../../src/modules/contracts/entities/credit-entry.entity';
import { Student } from '../../src/modules/students/entities/student.entity';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import type { PlanId } from '../../src/modules/teachers';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, runJob, signIn, truncateAll } from '../utils';

const TEACHER = '/api/v1/teacher';
const STUDENTS = `${TEACHER}/students`;
const NOW = '2027-01-15T12:00:00Z';

let app: NestExpressApplication;
let dataSource: DataSource;
const jobs = new RecordingJobsService();

beforeAll(async () => {
  const providers = [
    { provide: JobsService, useValue: jobs },
    { provide: StorageService, useValue: new InMemoryStorage() },
  ];
  const created = await createTestApp({ providers });
  ({ app, dataSource } = created);
  created.clock.set(NOW);
});

beforeEach(async () => {
  await truncateAll();
  jobs.jobs.length = 0;
});

afterAll(async () => {
  await app.close();
});

async function signInTeacher(overrides: DeepPartial<Teacher> = {}) {
  const user = await createUser(dataSource);
  const { id } = await createTeacher(dataSource, { ...overrides, userId: user.id });
  return { id, agent: await signIn(app, user.email) };
}

const subscriber = (subscriptionPlan: PlanId) =>
  signInTeacher({ subscriptionStatus: 'active', subscriptionPlan });

async function seedStudents(
  teacherId: string,
  count: number,
  status: Student['status'] = 'active',
) {
  const students = [];
  for (let index = 0; index < count; index += 1) {
    students.push(await createStudent(dataSource, { teacherId, status, name: `Aluno ${index}` }));
  }
  return students;
}

const onRoster = (teacherId: string) =>
  dataSource.getRepository(Student).count({ where: { teacherId } });
const addStudent = (agent: TestAgent, body: object = {}) =>
  agent.post(STUDENTS).send({ name: 'Carla', ...body });

describe('Limite de alunos', () => {
  test.each([
    ['inicio', 5],
    ['profissional', 30],
  ] as const)('Deve parar no limite do plano %s', async (plan, limit) => {
    const { id, agent } = await subscriber(plan);
    await seedStudents(id, limit - 1);
    await addStudent(agent).expect(201);
    const { body } = await addStudent(agent).expect(402);
    expect(body).toMatchObject({ code: 'STUDENT_LIMIT_REACHED' });
    expect(body.detail).toContain('limite de alunos');
    expect(await onRoster(id)).toBe(limit);
  });

  test.each([
    ['o plano Sem limite', { subscriptionStatus: 'active', subscriptionPlan: 'sem_limite' }],
    ['o período de teste', { subscriptionStatus: 'trialing' }],
  ] as const)('Não deve limitar %s', async (_case, overrides) => {
    const { id, agent } = await signInTeacher(overrides);
    await seedStudents(id, 30);
    await addStudent(agent).expect(201);
  });

  test('Não deve contar alunos arquivados, mas deve contar os pausados', async () => {
    const { id, agent } = await subscriber('inicio');
    await seedStudents(id, 4, 'paused');
    await seedStudents(id, 3, 'archived');
    await addStudent(agent).expect(201);
    await addStudent(agent).expect(402);
    await addStudent(agent, { status: 'archived' }).expect(201);
  });

  test('Não deve passar do limite com cadastros simultâneos', async () => {
    const { id, agent } = await subscriber('inicio');
    await seedStudents(id, 4);
    const attempts = Array.from({ length: 6 }, (_, index) =>
      addStudent(agent, { name: `Novo ${index}` }),
    );
    const statuses = (await Promise.all(attempts)).map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 402)).toHaveLength(5);
    expect(await onRoster(id)).toBe(5);
  });

  test('Deve recusar a reativação acima do limite e permitir as outras mudanças', async () => {
    const { id, agent } = await subscriber('inicio');
    const [active] = await seedStudents(id, 5);
    const [archived] = await seedStudents(id, 1, 'archived');
    const url = `${STUDENTS}/${archived!.id}`;
    const refused = await agent.patch(url).send({ status: 'active' }).expect(402);
    expect(refused.body.code).toBe('STUDENT_LIMIT_REACHED');
    await agent.patch(url).send({ goals: 'Viagem' }).expect(200);
    await agent.patch(`${STUDENTS}/${active!.id}`).send({ status: 'paused' }).expect(200);
    await agent.patch(`${STUDENTS}/${active!.id}`).send({ status: 'archived' }).expect(200);
    await agent.patch(url).send({ status: 'active' }).expect(200);
  });

  test('Não deve apagar nem esconder alunos depois de um downgrade', async () => {
    const { id, agent } = await subscriber('inicio');
    const [student] = await seedStudents(id, 8);
    const { body } = await agent.get(STUDENTS).expect(200);
    expect(body).toHaveLength(8);
    await agent.patch(`${STUDENTS}/${student!.id}`).send({ name: 'Bia' }).expect(200);
    const invite = await agent.post(`${STUDENTS}/${student!.id}/invite`).send({}).expect(402);
    expect(invite.body.code).toBe('STUDENT_LIMIT_REACHED');
  });

  test('Deve convidar quem está dentro do limite', async () => {
    const { id, agent } = await subscriber('inicio');
    const [student] = await seedStudents(id, 5);
    await agent.post(`${STUDENTS}/${student!.id}/invite`).send({}).expect(201);
  });

  test('Deve importar até o limite e explicar as linhas que sobraram', async () => {
    const { id, agent } = await subscriber('profissional');
    await seedStudents(id, 29);
    const { body } = await agent
      .post(`${STUDENTS}/import`)
      .attach('file', Buffer.from('nome\nAna\nBia\n'), {
        filename: 'alunos.csv',
        contentType: 'text/csv',
      })
      .expect(200);
    expect(body).toMatchObject({ created: 1, failed: 1 });
    expect(body.rows[1].errors).toEqual(['O limite de alunos do seu plano foi atingido']);
    expect(await onRoster(id)).toBe(30);
  });
});

describe('Recursos do plano', () => {
  const csv = (agent: TestAgent) =>
    agent.post(`${STUDENTS}/import`).attach('file', Buffer.from('nome\nAna\n'), {
      filename: 'alunos.csv',
      contentType: 'text/csv',
    });

  test.each([
    ['cobrança avulsa', (agent: TestAgent) => agent.post(`${TEACHER}/charges`).send({})],
    [
      'cobrança paga por fora',
      (agent: TestAgent) =>
        agent.post(`${TEACHER}/charges/99999999-9999-4999-8999-999999999999/mark-paid`).send({}),
    ],
    [
      'envio de material',
      (agent: TestAgent) => agent.post(`${TEACHER}/materials/upload-url`).send({}),
    ],
    ['cadastro de material', (agent: TestAgent) => agent.post(`${TEACHER}/materials`).send({})],
    ['conexão do calendário', (agent: TestAgent) => agent.get(`${TEACHER}/calendar/connect`)],
    ['ajuste do calendário', (agent: TestAgent) => agent.patch(`${TEACHER}/calendar`).send({})],
    ['importação de CSV', csv],
  ])('Não deve permitir %s no plano Início', async (_case, write) => {
    const { agent } = await subscriber('inicio');
    const { body } = await write(agent).expect(402);
    expect(body.code).toBe('PLAN_FEATURE_REQUIRED');
    expect(body.detail).toContain('Seu plano não inclui');
  });

  test.each(['charges', 'materials', 'calendar'])(
    'Deve continuar lendo %s no plano Início',
    async (resource) => {
      const { agent } = await subscriber('inicio');
      await agent.get(`${TEACHER}/${resource}`).expect(200);
    },
  );

  test('Deve importar CSV no plano Profissional', async () => {
    const { agent } = await subscriber('profissional');
    await csv(agent).expect(200);
  });

  async function sellPack(plan: PlanId) {
    const { id, agent } = await subscriber(plan);
    const [student] = await seedStudents(id, 1);
    const terms = { type: 'pack', priceCents: 30000, lessonsPerPack: 8 };
    const contract = await agent
      .post(`${STUDENTS}/${student!.id}/contracts`)
      .send({ ...terms, startsOn: '2027-01-15' })
      .expect(201);
    const url = `${TEACHER}/contracts/${contract.body.id}/packs`;
    const sale = await agent.post(url).send({ purchasedOn: '2027-01-15' }).expect(201);
    return { sale: sale.body, id };
  }

  test('Deve creditar o pacote sem cobrança quando o plano não tem cobranças', async () => {
    const { sale } = await sellPack('inicio');
    expect(sale.charge).toBeNull();
    expect(await dataSource.getRepository(CreditEntry).count()).toBe(1);
    expect(await dataSource.getRepository(Charge).count()).toBe(0);
  });

  test.each([
    ['inicio', 0],
    ['profissional', 1],
  ] as const)('Deve gerar as mensalidades do plano %s: %i', async (plan, expected) => {
    const { id, agent } = await subscriber('profissional');
    const [student] = await seedStudents(id, 1);
    const slots = [{ weekday: 1, start: '10:00', durationMin: 60 }];
    const terms = { type: 'monthly', priceCents: 30000, billingDay: 20 };
    await agent
      .post(`${STUDENTS}/${student!.id}/contracts`)
      .send({ ...terms, slots, startsOn: '2027-01-15' })
      .expect(201);
    await dataSource.getRepository(Teacher).update({ id }, { subscriptionPlan: plan });

    await runJob(app, 'charges.generate', { scheduledFor: NOW });

    expect(await dataSource.getRepository(Charge).count()).toBe(expected);
  });
});
