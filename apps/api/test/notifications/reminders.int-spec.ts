import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { API, createCharge, generate, reset } from '../billing/billing-app';
import type { BillingApp } from '../billing/billing-app';
import { createLesson } from '../factories/lesson.factory';
import { createStudent } from '../factories/student.factory';
import { createUser } from '../factories/user.factory';
import { createNotificationsApp, drainJobs, mailerOf, runReminders } from './notifications-app';

/** 09:00 of 15/01 in São Paulo. */
const NINE_AM = '2027-01-15T12:00:00Z';

let context: BillingApp;
let teacher: Awaited<ReturnType<typeof reset>>;

beforeAll(async () => {
  context = await createNotificationsApp();
});

afterAll(async () => {
  await context.app.close();
});

beforeEach(async () => {
  teacher = await reset(context);
  mailerOf(context).sent.length = 0;
});

/** A student of the teacher who signed up, with another address in the teacher's records. */
async function linkedStudent() {
  const user = await createUser(context.dataSource, { email: 'account@example.com' });
  const { teacherId } = teacher;
  const overrides = { teacherId, userId: user.id, email: 'record@example.com', name: 'Ana' };
  return { teacherId, studentId: (await createStudent(context.dataSource, overrides)).id };
}

describe('notifications.lesson-reminder', () => {
  const remind = () => runReminders(context, 'notifications.lesson-reminder', NINE_AM);

  test('Deve enviar um único lembrete à conta do aluno, mesmo rodando duas vezes', async () => {
    const owner = await linkedStudent();
    const startsAt = new Date('2027-01-16T11:00:00Z');
    await createLesson(context.dataSource, { ...owner, startsAt });
    await remind();
    await remind();
    expect(mailerOf(context).sent).toEqual([
      {
        to: 'account@example.com',
        template: 'lesson-reminder',
        data: {
          name: 'Ana',
          teacherName: 'Marina Duarte',
          startsAt: 'sábado, 16/01 às 08:00',
          link: `http://localhost:3001/aluno/${owner.studentId}/aulas`,
        },
      },
    ]);
  });

  test('Deve lembrar de novo a aula remarcada, com o novo horário', async () => {
    const owner = await linkedStudent();
    const startsAt = new Date('2027-01-16T11:00:00Z');
    const lesson = await createLesson(context.dataSource, { ...owner, startsAt });
    await remind();
    const moved = new Date('2027-01-17T11:00:00Z');
    await context.dataSource.getRepository(Lesson).update(lesson.id, { startsAt: moved });

    await runReminders(context, 'notifications.lesson-reminder', '2027-01-16T12:00:00Z');

    const announced = mailerOf(context).sent.map((mail) => mail.data as { startsAt: string });
    expect(announced.map((data) => data.startsAt)).toEqual([
      'sábado, 16/01 às 08:00',
      'domingo, 17/01 às 08:00',
    ]);
  });

  test.each([
    ['começa em menos de 23 horas', '2027-01-16T10:59:00Z', 'scheduled'],
    ['começa em 24 horas, que é da próxima execução', '2027-01-16T12:00:00Z', 'scheduled'],
    ['foi cancelada', '2027-01-16T11:30:00Z', 'canceled'],
  ] as const)('Não deve lembrar a aula que %s', async (_case, startsAt, status) => {
    const owner = await linkedStudent();
    await createLesson(context.dataSource, { ...owner, startsAt: new Date(startsAt), status });
    await remind();
    expect(mailerOf(context).sent).toEqual([]);
  });

  test('Não deve enviar a um aluno sem conta', async () => {
    const owner = { teacherId: teacher.teacherId, studentId: teacher.studentId };
    const startsAt = new Date('2027-01-16T11:30:00Z');
    await createLesson(context.dataSource, { ...owner, startsAt });
    await remind();
    expect(mailerOf(context).sent).toEqual([]);
  });
});

describe('notifications.charge-reminder', () => {
  const remind = (scheduledFor = NINE_AM) =>
    runReminders(context, 'notifications.charge-reminder', scheduledFor);

  async function chargedStudent(email: string | null = 'record@example.com') {
    const { teacherId } = teacher;
    const student = await createStudent(context.dataSource, { teacherId, email });
    return { teacherId, studentId: student.id };
  }

  const sent = () => mailerOf(context).sent.map(({ to, template }) => ({ to, template }));

  test.each([
    ['vence em 3 dias', '2027-01-18', 'pending', 'charge-reminder'],
    ['venceu há 1 dia', '2027-01-14', 'overdue', 'charge-overdue'],
    ['venceu há 7 dias', '2027-01-08', 'overdue', 'charge-overdue'],
    ['venceu há 1 dia e está na carência', '2027-01-14', 'pending', 'charge-overdue'],
  ] as const)(
    'Deve avisar uma única vez a cobrança que %s',
    async (_c, dueOn, status, template) => {
      await createCharge(context, { ...(await chargedStudent()), dueOn, status });
      await remind();
      await remind();
      expect(sent()).toEqual([{ to: 'record@example.com', template }]);
    },
  );

  test.each([
    ['vence hoje', '2027-01-15', 'pending'],
    ['vence em 2 dias', '2027-01-17', 'pending'],
    ['venceu há 2 dias', '2027-01-13', 'overdue'],
    ['foi paga', '2027-01-18', 'paid'],
    ['foi cancelada', '2027-01-14', 'canceled'],
  ] as const)('Não deve avisar a cobrança que %s', async (_case, dueOn, status) => {
    await createCharge(context, { ...(await chargedStudent()), dueOn, status });
    await remind();
    expect(sent()).toEqual([]);
  });

  test('Deve enviar os três avisos da mesma cobrança, cada um no seu dia', async () => {
    const charge = await createCharge(context, {
      ...(await chargedStudent()),
      dueOn: '2027-01-18',
    });
    await remind();
    await context.dataSource.query(`UPDATE charges SET status = 'overdue' WHERE id = $1`, [
      charge.id,
    ]);
    await remind('2027-01-19T12:00:00Z');
    await remind('2027-01-25T12:00:00Z');
    expect(sent().map(({ template }) => template)).toEqual([
      'charge-reminder',
      'charge-overdue',
      'charge-overdue',
    ]);
  });

  test('Não deve enviar a um aluno sem email', async () => {
    await createCharge(context, { ...(await chargedStudent(null)), dueOn: '2027-01-18' });
    await remind();
    expect(sent()).toEqual([]);
  });
});

describe('charge-created', () => {
  async function chargeFor(email: string) {
    const { teacherId, agent } = teacher;
    const student = await createStudent(context.dataSource, { teacherId, email });
    const body = {
      studentId: student.id,
      amountCents: 15000,
      dueOn: '2027-01-25',
      description: 'Aula avulsa',
    };
    const response = await agent.post(`${API}/charges`).send(body).expect(201);
    return { id: response.body.id as string, studentId: student.id };
  }

  test('Deve avisar o aluno da nova cobrança, depois da criação', async () => {
    await context.dataSource
      .getRepository(Teacher)
      .update(teacher.teacherId, { displayName: 'Marina' });
    const { studentId } = await chargeFor('record@example.com');
    expect(mailerOf(context).sent).toEqual([]);
    await drainJobs(context);
    expect(mailerOf(context).sent).toEqual([
      {
        to: 'record@example.com',
        template: 'charge-created',
        data: {
          name: 'Bruno Lima',
          teacherName: 'Marina',
          description: 'Aula avulsa',
          amount: 'R$\u00a0150,00',
          dueOn: '25/01/2027',
          link: `http://localhost:3001/aluno/${studentId}/pagamentos`,
          needsInvite: true,
        },
      },
    ]);
  });

  test('Não deve avisar uma cobrança cancelada antes do envio', async () => {
    const { id } = await chargeFor('record@example.com');
    await teacher.agent.post(`${API}/charges/${id}/cancel`).expect(200);
    await drainJobs(context);
    expect(mailerOf(context).sent).toEqual([]);
  });

  test('Não deve falhar a geração quando não há cobranças novas', async () => {
    await generate(context);
    expect(context.jobs.jobs).toEqual([]);
  });
});
