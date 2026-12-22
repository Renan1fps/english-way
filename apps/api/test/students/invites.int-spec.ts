import type TestAgent from 'supertest/lib/agent';
import { User } from '../../src/modules/auth/entities/user.entity';
import { GoogleIdentityClient } from '../../src/modules/auth/google/google-identity.client';
import { Student } from '../../src/modules/students/entities/student.entity';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createAuthApp, sessionCookieOf } from '../auth/auth-app';
import type { AuthApp } from '../auth/auth-app';
import { FakeGoogle } from '../auth/fake-google';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { signIn } from '../utils';

const APP_URL = 'http://localhost:3001';
const DAY_MS = 24 * 60 * 60 * 1000;
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const PASSWORD = 'a new long password';
const ENROLLMENTS = '/api/v1/student/enrollments';

const identity = {
  sub: 'google-1',
  email: 'bruno.google@example.com',
  name: 'Bruno',
  emailVerified: true,
};
const google = new FakeGoogle(identity);

let context: AuthApp;
let teacher: TestAgent;
let teacherId: string;
let teacherUserId: string;
let student: Student;

beforeAll(async () => {
  context = await createAuthApp({
    providers: [{ provide: GoogleIdentityClient, useValue: google }],
  });
});

beforeEach(async () => {
  await context.reset();
  google.identity = identity;
  const user = await createUser(context.dataSource);
  teacherUserId = user.id;
  teacherId = (await createTeacher(context.dataSource, { userId: user.id })).id;
  teacher = await signIn(context.app, user.email);
  student = await createStudent(context.dataSource, {
    teacherId,
    email: 'bruno@example.com',
    phone: '+5511987654321',
    cefrLevel: 'B1',
  });
});

afterAll(async () => {
  await context.app.close();
});

const invitePath = (id: string) => `/api/v1/teacher/students/${id}/invite`;

async function invite(id = student.id, agent = teacher): Promise<string> {
  const response = await agent.post(invitePath(id)).expect(201);
  return new URL(response.body.inviteUrl).pathname.split('/').at(-1) ?? '';
}

const preview = (token: string) => context.anonymous().get(`/api/v1/auth/invites/${token}`);

const accept = (token: string, body: object = { password: PASSWORD }) =>
  context.anonymous().post(`/api/v1/auth/invites/${token}/accept`).send(body);

const stored = (id = student.id) =>
  context.dataSource.getRepository(Student).findOneByOrFail({ id });

const users = () => context.dataSource.getRepository(User);

describe('POST /api/v1/teacher/students/:id/invite', () => {
  test('Deve gerar o link de 14 dias com o texto para o WhatsApp', async () => {
    const response = await teacher.post(invitePath(student.id)).expect(201);
    const { inviteUrl, expiresAt, whatsappText, whatsappUrl, googleEnabled } = response.body;
    expect(googleEnabled).toBe(false);
    expect(inviteUrl).toMatch(new RegExp(`^${APP_URL}/convite/[\\w-]{20,}$`));
    expect(expiresAt).toBe(new Date(context.clock.now().getTime() + 14 * DAY_MS).toISOString());
    expect(whatsappText).toBe(
      `Olá Bruno Lima! Criei seu acesso à minha área de alunos no TeacherHub: ${inviteUrl}`,
    );
    expect(whatsappUrl).toBe(
      `https://wa.me/5511987654321?text=${encodeURIComponent(whatsappText)}`,
    );
  });

  test('Deve invalidar o convite anterior ao gerar outro', async () => {
    const first = await invite();
    const second = await invite();
    await preview(first).expect(404);
    await accept(first).expect(404);
    await preview(second).expect(200);
  });

  test('Não deve convidar um aluno que já tem conta', async () => {
    const account = await createUser(context.dataSource);
    const linked = await createStudent(context.dataSource, { teacherId, userId: account.id });
    const response = await teacher.post(invitePath(linked.id)).expect(409);
    expect(response.body.code).toBe('STUDENT_ALREADY_LINKED');
  });

  test('Não deve convidar o aluno de outro professor', async () => {
    const foreign = await createStudent(context.dataSource);
    for (const id of [foreign.id, MISSING_ID, 'not-a-uuid']) {
      const response = await teacher.post(invitePath(id)).expect(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
    expect(await context.dataSource.query('SELECT id FROM auth_tokens')).toEqual([]);
  });
});

describe('POST /api/v1/teacher/students/:id/invite por email', () => {
  test('Não deve enviar email sem pedido do professor', async () => {
    await invite();
    expect(context.mailer.sent).toEqual([]);
  });

  test('Deve enviar o convite ao email do aluno quando pedido', async () => {
    const url = invitePath(student.id);
    const response = await teacher.post(url).send({ sendEmail: true }).expect(201);
    expect(context.mailer.sent).toEqual([
      {
        to: 'bruno@example.com',
        template: 'invite',
        data: { name: 'Bruno Lima', teacherName: 'Marina Duarte', link: response.body.inviteUrl },
      },
    ]);
  });

  test('Não deve enviar, nem trocar o convite, de um aluno sem email', async () => {
    const other = await createStudent(context.dataSource, { teacherId });
    const token = await invite(other.id);
    const url = invitePath(other.id);
    const response = await teacher.post(url).send({ sendEmail: true }).expect(422);
    expect(response.body.code).toBe('STUDENT_EMAIL_REQUIRED');
    await preview(token).expect(200);
  });
});

describe('GET /api/v1/auth/invites/:token', () => {
  test('Deve mostrar quem convidou e quem foi convidado', async () => {
    const response = await preview(await invite()).expect(200);
    expect(response.body).toEqual({
      teacherName: 'Marina Duarte',
      studentName: 'Bruno Lima',
      email: 'bruno@example.com',
      hasAccount: false,
      // The test environment has no Google credentials.
      googleEnabled: false,
    });
  });

  test('Deve avisar que o email já tem conta', async () => {
    await createUser(context.dataSource, { email: 'BRUNO@example.com' });
    const response = await preview(await invite()).expect(200);
    expect(response.body.hasAccount).toBe(true);
  });

  test('Não deve aceitar um convite vencido', async () => {
    const token = await invite();
    context.clock.advance(14 * DAY_MS);
    for (const response of [await preview(token), await accept(token)]) {
      expect(response.status).toBe(404);
      expect(response.body.code).toBe('INVITE_INVALID');
    }
    expect((await stored()).userId).toBeNull();
  });

  test('Não deve aceitar um token desconhecido', async () => {
    const response = await preview('unknown-token').expect(404);
    expect(response.body.code).toBe('INVITE_INVALID');
  });
});

describe('POST /api/v1/auth/invites/:token/accept', () => {
  test('Deve criar a conta sem verificar o email, abrir a sessão e mostrar a matrícula', async () => {
    const token = await invite();
    const response = await accept(token).expect(204);
    const cookie = sessionCookieOf(response) ?? '';
    const user = await users().findOneByOrFail({ email: 'bruno@example.com' });
    expect(user).toMatchObject({ name: 'Bruno Lima', emailVerifiedAt: null });
    expect((await stored()).userId).toBe(user.id);
    const enrollment = {
      studentId: student.id,
      teacherId,
      teacherName: 'Marina Duarte',
      teacherTimezone: 'America/Sao_Paulo',
      status: 'active',
      cefrLevel: 'B1',
    };
    const list = await context.anonymous().get(ENROLLMENTS).set('cookie', cookie).expect(200);
    expect(list.body).toEqual([enrollment]);
    const me = await context.anonymous().get('/api/v1/auth/me').set('cookie', cookie).expect(200);
    expect(me.body).toMatchObject({ teacher: null, enrollments: [enrollment] });
    expect(await context.dataSource.getRepository(Teacher).count()).toBe(1);
  });

  test('Deve usar o nome enviado na conta nova', async () => {
    await accept(await invite(), { password: PASSWORD, name: ' Bruno L. ' }).expect(204);
    expect((await users().findOneByOrFail({ email: 'bruno@example.com' })).name).toBe('Bruno L.');
  });

  test('Deve ser de uso único', async () => {
    const token = await invite();
    await accept(token).expect(204);
    const response = await accept(token).expect(404);
    expect(response.body.code).toBe('INVITE_INVALID');
  });

  test('Deve ligar uma só vez quando aceito em paralelo', async () => {
    const token = await invite();
    const responses = await Promise.all([accept(token), accept(token)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([204, 404]);
  });

  test('Deve ligar quem já está logado, mesmo de outro professor, sem pedir senha', async () => {
    const account = await createUser(context.dataSource);
    await createStudent(context.dataSource, { userId: account.id });
    const agent = await signIn(context.app, account.email);
    const token = await invite();
    await agent.post(`/api/v1/auth/invites/${token}/accept`).expect(204);
    expect((await stored()).userId).toBe(account.id);
    const list = await agent.get(ENROLLMENTS).expect(200);
    expect(list.body).toHaveLength(2);
  });

  test('Não deve ligar a mesma conta a dois alunos do mesmo professor', async () => {
    const account = await createUser(context.dataSource);
    await createStudent(context.dataSource, { teacherId, userId: account.id });
    const agent = await signIn(context.app, account.email);
    const token = await invite();
    const response = await agent.post(`/api/v1/auth/invites/${token}/accept`).expect(409);
    expect(response.body.code).toBe('ALREADY_ENROLLED');
    expect((await stored()).userId).toBeNull();
    await preview(token).expect(200);
  });

  test('Não deve criar outra conta para um email que já tem uma', async () => {
    await createUser(context.dataSource, { email: 'bruno@example.com' });
    const token = await invite();
    const response = await accept(token).expect(409);
    expect(response.body.code).toBe('ACCOUNT_EXISTS_LOGIN_REQUIRED');
    expect((await stored()).userId).toBeNull();
    await preview(token).expect(200);
  });

  test.each([{}, { password: 'short' }, { password: PASSWORD, email: 'x@example.com' }])(
    'Não deve criar a conta com %j',
    async (body) => {
      const token = await invite();
      const response = await accept(token, body).expect(400);
      expect(response.body.code).toBe('VALIDATION_FAILED');
      expect(await users().count()).toBe(1);
      await preview(token).expect(200);
    },
  );

  test('Não deve criar conta com senha para um aluno sem email', async () => {
    const { id } = await createStudent(context.dataSource, { teacherId });
    const response = await accept(await invite(id)).expect(422);
    expect(response.body.code).toBe('INVITE_EMAIL_REQUIRED');
  });

  test('Deve limitar as tentativas por visitante', async () => {
    const results: number[] = [];
    for (let index = 0; index < 11; index += 1) {
      results.push((await accept('unknown-token')).status);
    }
    expect(results).toEqual([...Array(10).fill(404), 429]);
  });
});

describe('Convite aceito pelo Google', () => {
  async function signInWithGoogle(query: { invite?: string } = {}) {
    const start = await context.anonymous().get('/api/v1/auth/google').query(query).expect(302);
    const state = new URL(start.headers.location ?? '').searchParams.get('state') ?? '';
    const cookie = String(start.headers['set-cookie']).split(';')[0] ?? '';
    return context
      .anonymous()
      .get('/api/v1/auth/google/callback')
      .set('cookie', cookie)
      .query({ code: 'code', state })
      .expect(302);
  }

  test('Deve ligar o aluno à conta criada, sem torná-la professor', async () => {
    const response = await signInWithGoogle({ invite: await invite() });
    expect(response.headers.location).toBe(`${APP_URL}/aluno`);
    const user = await users().findOneByOrFail({ email: google.identity.email });
    expect((await stored()).userId).toBe(user.id);
    expect(user.id).not.toBe(teacherUserId);
    expect(await context.dataSource.getRepository(Teacher).count()).toBe(1);
  });

  test('Não deve criar a conta com um convite vencido', async () => {
    const token = await invite();
    context.clock.advance(14 * DAY_MS);
    const response = await signInWithGoogle({ invite: token });
    expect(response.headers.location).toBe(`${APP_URL}/entrar?erro=INVITE_INVALID`);
    expect(await users().count()).toBe(1);
  });

  test('Deve tirar o acesso de quem aceitou o convite quando o dono do email entra', async () => {
    const byTeacher = await accept(await invite()).expect(204);
    const login = () =>
      context
        .anonymous()
        .post('/api/v1/auth/login')
        .send({ email: 'bruno@example.com', password: PASSWORD });
    const me = (cookie: string | undefined) =>
      context
        .anonymous()
        .get('/api/v1/auth/me')
        .set('cookie', cookie ?? '');
    await login().expect(204);
    google.identity = { ...identity, email: 'bruno@example.com' };
    const owner = sessionCookieOf(await signInWithGoogle());
    await login().expect(401);
    await me(sessionCookieOf(byTeacher)).expect(401);
    const account = await me(owner).expect(200);
    expect(account.body.enrollments).toMatchObject([{ studentId: student.id }]);
    expect((await stored()).userId).toBe(account.body.id);
  });
});
