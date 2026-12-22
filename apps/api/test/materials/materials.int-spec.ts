import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { InMemoryStorage, StorageService } from '../../src/common/storage';
import { createLesson } from '../factories/lesson.factory';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, signIn, truncateAll } from '../utils';

const TEACHER_URL = '/api/v1/teacher/materials';
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const PDF = { filename: 'Aula 1.pdf', mime: 'application/pdf', size: 1024 };
const MEGABYTE = 1024 * 1024;

const storage = new InMemoryStorage();
let app: NestExpressApplication;
let dataSource: DataSource;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp({
    providers: [{ provide: StorageService, useValue: storage }],
  }));
});

beforeEach(async () => {
  await truncateAll();
  storage.clear();
});

afterAll(async () => {
  await app.close();
});

/** A signed-in teacher with one student, who has an account of their own. */
async function setup() {
  const user = await createUser(dataSource);
  const teacher = await createTeacher(dataSource, { userId: user.id });
  const studentUser = await createUser(dataSource);
  const student = await createStudent(dataSource, {
    teacherId: teacher.id,
    userId: studentUser.id,
  });
  const agent = await signIn(app, user.email);
  return { teacher, student, agent, studentEmail: studentUser.email };
}

type Setup = Awaited<ReturnType<typeof setup>>;

const lessonOf = async ({ teacher, student }: Setup) =>
  (await createLesson(dataSource, { teacherId: teacher.id, studentId: student.id })).id;

type Agent = Awaited<ReturnType<typeof signIn>>;

/** Asks for an upload URL and uploads, as the browser would. */
async function upload(agent: Agent, file = PDF): Promise<string> {
  const response = await agent.post(`${TEACHER_URL}/upload-url`).send(file).expect(201);
  const { storageKey } = response.body;
  storage.put(storageKey, { mime: file.mime, sizeBytes: file.size });
  return storageKey;
}

async function createFile(agent: Agent, extra: Record<string, string> = {}) {
  const storageKey = await upload(agent);
  const body = { kind: 'file', title: 'Aula 1', storageKey, ...extra };
  const response = await agent.post(TEACHER_URL).send(body).expect(201);
  return { id: response.body.id as string, storageKey, body: response.body };
}

async function createLink(agent: Agent, extra: Record<string, string> = {}) {
  const body = { kind: 'link', title: 'Video', url: 'https://example.com/video', ...extra };
  const response = await agent.post(TEACHER_URL).send(body).expect(201);
  return response.body;
}

const studentUrl = (sid: string) => `/api/v1/student/enrollments/${sid}/materials`;

describe('POST /api/v1/teacher/materials/upload-url', () => {
  test('Deve devolver a URL, os cabeçalhos e a chave na pasta do professor', async () => {
    const { agent, teacher } = await setup();
    const response = await agent.post(`${TEACHER_URL}/upload-url`).send(PDF).expect(201);
    expect(response.body).toEqual({
      storageKey: expect.stringMatching(
        new RegExp(`^teachers/${teacher.id}/materials/[0-9a-f-]{36}/Aula-1.pdf$`),
      ),
      uploadUrl: expect.stringContaining(response.body.storageKey),
      headers: { 'Content-Type': 'application/pdf' },
    });
  });

  test('Deve aceitar exatamente 20 MB', async () => {
    const { agent } = await setup();
    const file = { ...PDF, size: 20 * MEGABYTE };
    await agent.post(`${TEACHER_URL}/upload-url`).send(file).expect(201);
  });

  test.each([
    ['um arquivo de 21 MB', { ...PDF, size: 21 * MEGABYTE }, 'VALIDATION_FAILED'],
    ['um arquivo vazio', { ...PDF, size: 0 }, 'VALIDATION_FAILED'],
    [
      'um executável',
      { filename: 'x.exe', mime: 'application/x-msdownload', size: 10 },
      'FILE_TYPE_NOT_ALLOWED',
    ],
    ['um executável disfarçado', { ...PDF, filename: 'x.exe' }, 'FILE_TYPE_NOT_ALLOWED'],
  ])('Não deve aceitar %s', async (_case, file, code) => {
    const { agent } = await setup();
    const response = await agent.post(`${TEACHER_URL}/upload-url`).send(file).expect(400);
    expect(response.body.code).toBe(code);
  });

  test('Não deve aceitar quem não é professor', async () => {
    const user = await createUser(dataSource);
    const agent = await signIn(app, user.email);
    await agent.post(`${TEACHER_URL}/upload-url`).send(PDF).expect(403);
    await request(app.getHttpServer()).post(`${TEACHER_URL}/upload-url`).send(PDF).expect(401);
  });
});

describe('POST /api/v1/teacher/materials', () => {
  test('Deve guardar o arquivo com o tipo e o tamanho lidos do armazenamento', async () => {
    const { agent, student } = await setup();
    const { body } = await createFile(agent, { studentId: student.id });
    expect(body).toEqual({
      id: expect.any(String),
      kind: 'file',
      title: 'Aula 1',
      studentId: student.id,
      lessonId: null,
      url: null,
      mime: 'application/pdf',
      sizeBytes: 1024,
      createdAt: expect.any(String),
    });
  });

  test('Deve guardar um link na biblioteca do professor', async () => {
    const { agent } = await setup();
    const body = await createLink(agent);
    expect(body).toMatchObject({
      url: 'https://example.com/video',
      studentId: null,
      mime: null,
      sizeBytes: null,
    });
  });

  test.each([
    ['com o aluno informado', true],
    ['com o aluno tirado da aula', false],
  ])('Deve guardar o material da aula %s', async (_case, isStudentSent) => {
    const context = await setup();
    const { agent, student } = context;
    const lessonId = await lessonOf(context);
    const extra: Record<string, string> = isStudentSent ? { studentId: student.id } : {};
    const body = await createLink(agent, { ...extra, lessonId });
    expect(body).toMatchObject({ studentId: student.id, lessonId });
  });

  test('Não deve aceitar um aluno diferente do da aula', async () => {
    const context = await setup();
    const { agent, teacher } = context;
    const second = await createStudent(dataSource, { teacherId: teacher.id });
    const lessonId = await lessonOf(context);
    const body = { kind: 'link', title: 'V', url: 'https://example.com', lessonId };
    const response = await agent
      .post(TEACHER_URL)
      .send({ ...body, studentId: second.id })
      .expect(400);
    expect(response.body.code).toBe('LESSON_STUDENT_MISMATCH');
  });

  test('Não deve aceitar uma aula inexistente ou de outro professor', async () => {
    const owner = await setup();
    const intruder = await setup();
    const lessonId = await lessonOf(owner);
    const body = { kind: 'link', title: 'V', url: 'https://example.com' };
    for (const extra of [{ lessonId }, { lessonId, studentId: intruder.student.id }]) {
      await intruder.agent
        .post(TEACHER_URL)
        .send({ ...body, ...extra })
        .expect(404);
    }
    await owner.agent
      .post(TEACHER_URL)
      .send({ ...body, lessonId: MISSING_ID })
      .expect(404);
  });

  test('Deve manter o material do aluno quando a aula é removida', async () => {
    const context = await setup();
    const { agent, student } = context;
    const lessonId = await lessonOf(context);
    const { id } = await createLink(agent, { lessonId });
    await dataSource.query('DELETE FROM lessons WHERE id = $1', [lessonId]);
    const response = await agent.get(TEACHER_URL).expect(200);
    expect(response.body).toEqual([
      expect.objectContaining({ id, studentId: student.id, lessonId: null }),
    ]);
  });

  test.each([
    ['um link sem https', { kind: 'link', title: 'V', url: 'http://example.com' }],
    ['um link sem url', { kind: 'link', title: 'V' }],
    ['um arquivo sem chave', { kind: 'file', title: 'V' }],
    ['um arquivo com url', { kind: 'file', title: 'V', storageKey: 'k', url: 'https://a.com' }],
    ['um material sem título', { kind: 'link', title: '  ', url: 'https://example.com' }],
  ])('Não deve aceitar %s', async (_case, body) => {
    const { agent } = await setup();
    const response = await agent.post(TEACHER_URL).send(body).expect(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  test('Não deve aceitar uma chave sem upload', async () => {
    const { agent } = await setup();
    const response = await agent.post(`${TEACHER_URL}/upload-url`).send(PDF).expect(201);
    const body = { kind: 'file', title: 'V', storageKey: response.body.storageKey };
    const created = await agent.post(TEACHER_URL).send(body).expect(400);
    expect(created.body.code).toBe('UPLOAD_NOT_FOUND');
  });

  test.each([
    ['maior que o limite', { mime: 'application/pdf', sizeBytes: 21 * MEGABYTE }],
    ['de outro tipo', { mime: 'text/html', sizeBytes: 10 }],
  ])('Não deve aceitar um objeto %s', async (_case, object) => {
    const { agent } = await setup();
    const storageKey = await upload(agent);
    storage.put(storageKey, object);
    const body = { kind: 'file', title: 'V', storageKey };
    const response = await agent.post(TEACHER_URL).send(body).expect(400);
    expect(response.body.code).toBe('UPLOAD_NOT_FOUND');
  });

  test('Não deve aceitar a chave de outro professor', async () => {
    const owner = await setup();
    const intruder = await setup();
    const storageKey = await upload(owner.agent);
    const body = { kind: 'file', title: 'V', storageKey };
    const response = await intruder.agent.post(TEACHER_URL).send(body).expect(400);
    expect(response.body.code).toBe('UPLOAD_NOT_FOUND');
  });

  test('Não deve usar o mesmo upload em dois materiais', async () => {
    const { agent } = await setup();
    const { storageKey } = await createFile(agent);
    const body = { kind: 'file', title: 'Cópia', storageKey };
    const response = await agent.post(TEACHER_URL).send(body).expect(409);
    expect(response.body.code).toBe('UPLOAD_ALREADY_USED');
  });

  test('Não deve aceitar o aluno de outro professor', async () => {
    const owner = await setup();
    const intruder = await setup();
    const body = { kind: 'link', title: 'V', url: 'https://example.com' };
    const response = await intruder.agent
      .post(TEACHER_URL)
      .send({ ...body, studentId: owner.student.id })
      .expect(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });
});

describe('GET /api/v1/teacher/materials', () => {
  test('Deve filtrar por aluno e por aula', async () => {
    const context = await setup();
    const { agent, student } = context;
    const lessonId = await lessonOf(context);
    const library = await createLink(agent);
    const ofStudent = await createLink(agent, { studentId: student.id });
    const ofLesson = await createLink(agent, { studentId: student.id, lessonId });
    const ids = async (query: Record<string, string>) => {
      const response = await agent.get(TEACHER_URL).query(query).expect(200);
      return response.body.map((material: { id: string }) => material.id).sort();
    };
    expect(await ids({})).toEqual([library.id, ofStudent.id, ofLesson.id].sort());
    expect(await ids({ studentId: student.id })).toEqual([ofStudent.id, ofLesson.id].sort());
    expect(await ids({ lessonId })).toEqual([ofLesson.id]);
  });

  test('Não deve mostrar materiais de outro professor', async () => {
    const owner = await setup();
    const intruder = await setup();
    await createLink(owner.agent, { studentId: owner.student.id });
    const all = await intruder.agent.get(TEACHER_URL).expect(200);
    expect(all.body).toEqual([]);
    const response = await intruder.agent
      .get(TEACHER_URL)
      .query({ studentId: owner.student.id })
      .expect(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });
});

describe('DELETE e download do professor', () => {
  test('Deve redirecionar para uma URL de 10 minutos', async () => {
    const { agent } = await setup();
    const { id, storageKey } = await createFile(agent);
    const response = await agent.get(`${TEACHER_URL}/${id}/download`).expect(302);
    expect(response.headers.location).toBe(await storage.presignGet(storageKey, 'Aula-1.pdf'));
    expect(response.headers.location).toContain('expires=600');
  });

  test('Deve redirecionar um link para o próprio endereço', async () => {
    const { agent } = await setup();
    const { id, url } = await createLink(agent);
    const response = await agent.get(`${TEACHER_URL}/${id}/download`).expect(302);
    expect(response.headers.location).toBe(url);
  });

  test('Deve apagar o material e o objeto', async () => {
    const { agent } = await setup();
    const { id, storageKey } = await createFile(agent);
    await agent.delete(`${TEACHER_URL}/${id}`).expect(204);
    expect(storage.objects.has(storageKey)).toBe(false);
    await agent.get(`${TEACHER_URL}/${id}/download`).expect(404);
  });

  test('Não deve apagar nem baixar o material de outro professor', async () => {
    const owner = await setup();
    const intruder = await setup();
    const { id, storageKey } = await createFile(owner.agent);
    for (const target of [id, MISSING_ID, 'not-a-uuid']) {
      await intruder.agent.delete(`${TEACHER_URL}/${target}`).expect(404);
      const response = await intruder.agent.get(`${TEACHER_URL}/${target}/download`).expect(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
    expect(storage.objects.has(storageKey)).toBe(true);
  });
});

describe('/api/v1/student/enrollments/:sid/materials', () => {
  test('Deve mostrar ao aluno só o que é dele, mesmo arquivado', async () => {
    const { agent, teacher, student, studentEmail } = await setup();
    const classmate = await createStudent(dataSource, { teacherId: teacher.id });
    const own = await createFile(agent, { studentId: student.id });
    await createLink(agent);
    await createLink(agent, { studentId: classmate.id });
    await dataSource.query(`UPDATE students SET status = 'archived' WHERE id = $1`, [student.id]);
    const studentAgent = await signIn(app, studentEmail);
    const response = await studentAgent.get(studentUrl(student.id)).expect(200);
    expect(response.body).toEqual([
      {
        id: own.id,
        kind: 'file',
        title: 'Aula 1',
        lessonId: null,
        url: null,
        mime: 'application/pdf',
        sizeBytes: 1024,
        createdAt: expect.any(String),
      },
    ]);
    const download = await studentAgent
      .get(`${studentUrl(student.id)}/${own.id}/download`)
      .expect(302);
    expect(download.headers.location).toContain(own.storageKey);
  });

  test('Não deve baixar o que não é do aluno', async () => {
    const { agent, teacher, student, studentEmail } = await setup();
    const other = await setup();
    const classmate = await createStudent(dataSource, { teacherId: teacher.id });
    const library = await createLink(agent);
    const ofClassmate = await createLink(agent, { studentId: classmate.id });
    const foreign = await createLink(other.agent, { studentId: other.student.id });
    const studentAgent = await signIn(app, studentEmail);
    for (const id of [library.id, ofClassmate.id, foreign.id, 'not-a-uuid']) {
      const url = `${studentUrl(student.id)}/${id}/download`;
      const response = await studentAgent.get(url).expect(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
  });

  test('Não deve abrir a matrícula de outro usuário', async () => {
    const owner = await setup();
    const intruder = await setup();
    const { id } = await createLink(owner.agent, { studentId: owner.student.id });
    const studentAgent = await signIn(app, intruder.studentEmail);
    await studentAgent.get(studentUrl(owner.student.id)).expect(404);
    await studentAgent.get(`${studentUrl(owner.student.id)}/${id}/download`).expect(404);
  });
});
