import { Student } from '../../src/modules/students/entities/student.entity';
import { API, createCharge, reset, signUpTeacher } from '../billing/billing-app';
import type { BillingApp } from '../billing/billing-app';
import { createLesson } from '../factories/lesson.factory';
import { createStudent } from '../factories/student.factory';
import { createUser } from '../factories/user.factory';
import { createNotificationsApp } from './notifications-app';

let context: BillingApp;
let teacher: Awaited<ReturnType<typeof reset>>;
let owner: { teacherId: string; studentId: string };

beforeAll(async () => {
  context = await createNotificationsApp();
});

afterAll(async () => {
  await context.app.close();
});

beforeEach(async () => {
  teacher = await reset(context);
  const { teacherId } = teacher;
  const overrides = { teacherId, name: 'Ana', phone: '+5511987654321' };
  owner = { teacherId, studentId: (await createStudent(context.dataSource, overrides)).id };
});

/** A lesson of 15/01 at 08:00 in São Paulo, already given. */
async function loggedLesson() {
  const startsAt = new Date('2027-01-15T11:00:00Z');
  const lesson = await createLesson(context.dataSource, { ...owner, startsAt });
  await teacher.agent
    .put(`${API}/lessons/${lesson.id}/log`)
    .send({
      topic: 'Past simple',
      homework: 'Exercise 3',
      notesPrivate: 'private-note',
      items: [
        { kind: 'vocabulary', content: 'shared-word' },
        { kind: 'vocabulary', content: 'hidden-word', shared: false },
      ],
    })
    .expect(200);
  return lesson.id;
}

const share = (path: string) => teacher.agent.get(`${API}/share/${path}`);

test('Deve compartilhar o resumo da aula sem nada do que é privado', async () => {
  const { body } = await share(`lesson-summary/${await loggedLesson()}`).expect(200);
  expect(body.text).toBe(
    [
      'Olá Ana! Resumo da aula de sexta-feira, 15/01 às 08:00:',
      'Tema: Past simple',
      'Tarefa: Exercise 3',
      'Vocabulário: shared-word',
      `Veja na sua área: http://localhost:3001/aluno/${owner.studentId}/aulas`,
      'Ainda sem acesso? Me peça o link de convite.',
    ].join('\n'),
  );
  expect(body.whatsappUrl).toBe(
    `https://wa.me/5511987654321?text=${encodeURIComponent(body.text)}`,
  );
});

test('Deve compartilhar a cobrança, o lembrete e a reposição', async () => {
  const charge = await createCharge(context, owner);
  const lesson = await createLesson(context.dataSource, { ...owner, isMakeup: true });
  const charged = await share(`charge/${charge.id}`).expect(200);
  const payments = `http://localhost:3001/aluno/${owner.studentId}/pagamentos`;
  expect(charged.body.text).toContain(payments);
  const reminder = await share(`reminder/${lesson.id}`).expect(200);
  expect(reminder.body.text).toContain('nossa aula é segunda-feira, 18/01 às 10:00');
  const makeup = await share(`makeup/${lesson.id}`).expect(200);
  expect(makeup.body.text).toContain('reposição está confirmada');
});

test('Não deve pedir o convite a quem já tem conta', async () => {
  const user = await createUser(context.dataSource);
  await context.dataSource.getRepository(Student).update(owner.studentId, { userId: user.id });
  const lesson = await createLesson(context.dataSource, owner);
  const { body } = await share(`reminder/${lesson.id}`).expect(200);
  expect(body.text).toContain(`/aluno/${owner.studentId}/aulas`);
  expect(body.text).not.toContain('convite');
});

test('Não deve compartilhar o resumo de uma aula sem registro', async () => {
  const lesson = await createLesson(context.dataSource, owner);
  const response = await share(`lesson-summary/${lesson.id}`).expect(404);
  expect(response.body.code).toBe('LESSON_LOG_NOT_FOUND');
});

test.each([
  ['reminder', { status: 'canceled' }, 409, 'LESSON_NOT_SCHEDULED'],
  ['makeup', { status: 'completed', isMakeup: true }, 409, 'LESSON_NOT_SCHEDULED'],
  ['makeup', {}, 422, 'LESSON_NOT_MAKEUP'],
] as const)('Não deve compartilhar %s da aula %j', async (kind, overrides, status, code) => {
  const lesson = await createLesson(context.dataSource, { ...owner, ...overrides });
  const response = await share(`${kind}/${lesson.id}`).expect(status);
  expect(response.body.code).toBe(code);
});

test.each(['lesson-summary', 'charge', 'reminder', 'makeup'])(
  'Não deve revelar o %s de outro professor',
  async (kind) => {
    const lessonId = await loggedLesson();
    const charge = await createCharge(context, owner);
    const id = kind === 'charge' ? charge.id : lessonId;
    const other = await signUpTeacher(context);
    const response = await other.agent.get(`${API}/share/${kind}/${id}`).expect(404);
    expect(response.body.code).toBe('NOT_FOUND');
  },
);

test.each(['lesson-summary', 'charge', 'reminder', 'makeup'])(
  'Não deve compartilhar %s com um id que não existe',
  async (kind) => {
    const response = await share(`${kind}/not-a-uuid`).expect(404);
    expect(response.body.code).toBe('NOT_FOUND');
  },
);
