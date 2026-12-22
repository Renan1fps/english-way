import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import type { DataSource } from 'typeorm';
import { Student } from '../../src/modules/students/entities/student.entity';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, signIn, truncateAll } from '../utils';

const IMPORT = '/api/v1/teacher/students/import';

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

function upload(content: string | Buffer, contentType = 'text/csv') {
  const file = Buffer.from(content);
  return agent.post(IMPORT).attach('file', file, { filename: 'alunos.csv', contentType });
}

const roster = () =>
  dataSource.getRepository(Student).find({ where: { teacherId }, order: { name: 'ASC' } });

describe('POST /api/v1/teacher/students/import', () => {
  test('Deve criar as linhas válidas e relatar as demais', async () => {
    await createStudent(dataSource, { teacherId, name: 'Antiga', email: 'antiga@example.com' });
    const response = await upload(
      [
        'Nome;E-mail;Celular;Nível;CPF',
        'Bruno;bruno@example.com;(11) 98765-4321;b1;529.982.247-25',
        'Antiga;ANTIGA@example.com;;;',
        ';sem-nome@example.com;;;',
        ';;;;',
        'Carla;carla@;123;Z9;',
        'Bruno repetido;bruno@example.com;;;',
        'Davi;;;;',
      ].join('\r\n'),
    ).expect(200);
    const id = expect.any(String);
    const duplicate = ['Já existe um aluno com este e-mail'];
    expect(response.body).toEqual({
      created: 2,
      skipped: 2,
      failed: 2,
      rows: [
        { row: 2, status: 'created', studentId: id },
        { row: 3, status: 'skipped', errors: duplicate },
        { row: 4, status: 'failed', errors: ['Nome é obrigatório'] },
        {
          row: 6,
          status: 'failed',
          errors: [
            'E-mail inválido',
            'Telefone inválido',
            'Nível deve ser A1, A2, B1, B2, C1 ou C2',
          ],
        },
        { row: 7, status: 'skipped', errors: duplicate },
        { row: 8, status: 'created', studentId: id },
      ],
    });
    const students = await roster();
    expect(students.map(({ name }) => name)).toEqual(['Antiga', 'Bruno', 'Davi']);
    expect(students[1]).toMatchObject({ phone: '+5511987654321', cefrLevel: 'B1' });
    expect(students[1]?.taxIdEncrypted).toMatch(/^v1:/);
  });

  test('Deve ler um arquivo Latin-1 enviado como o Excel envia', async () => {
    const content = Buffer.from('nome,objetivos\nJoão,Conversação', 'latin1');
    await upload(content, 'application/vnd.ms-excel').expect(200);
    expect((await roster())[0]).toMatchObject({ name: 'João', goals: 'Conversação' });
  });

  test('Não deve considerar os alunos de outro professor', async () => {
    const foreign = await createStudent(dataSource, { email: 'bruno@example.com' });
    const response = await upload('name,email\nBruno,bruno@example.com').expect(200);
    expect(response.body.created).toBe(1);
    expect(await roster()).toHaveLength(1);
    const stored = await dataSource.getRepository(Student).findOneByOrFail({ id: foreign.id });
    expect(stored.name).toBe('Bruno Lima');
  });

  test('Deve aceitar 500 linhas', async () => {
    const lines = Array.from({ length: 500 }, (_value, index) => `Aluno ${index}`);
    const response = await upload(['nome', ...lines].join('\n')).expect(200);
    expect(response.body.created).toBe(500);
  });

  test.each([
    ['mais de 500 linhas', `nome\n${'Ana\n'.repeat(501)}`, 'CSV_TOO_MANY_ROWS'],
    ['sem a coluna do nome', 'email\nana@example.com', 'CSV_MISSING_NAME_COLUMN'],
    ['vazio', '', 'CSV_MISSING_NAME_COLUMN'],
    ['com aspas sem fechar', 'nome\n"Ana', 'CSV_INVALID'],
  ])('Não deve importar um arquivo %s', async (_case, content, code) => {
    const response = await upload(content).expect(400);
    expect(response.body.code).toBe(code);
    expect(await roster()).toEqual([]);
  });

  test('Não deve aceitar outro tipo de arquivo', async () => {
    const response = await upload('nome\nAna', 'application/pdf').expect(400);
    expect(response.body.code).toBe('CSV_INVALID_TYPE');
  });

  test('Não deve aceitar o pedido sem arquivo', async () => {
    const response = await agent.post(IMPORT).expect(400);
    expect(response.body.code).toBe('CSV_FILE_REQUIRED');
  });

  test('Não deve aceitar mais de 1 MB', async () => {
    await upload(`nome\n${'a'.repeat(1024 * 1024)}`).expect(413);
    expect(await roster()).toEqual([]);
  });

  test('Não deve importar para quem não é professor', async () => {
    const user = await createUser(dataSource);
    const stranger = await signIn(app, user.email);
    const response = await stranger.post(IMPORT).expect(403);
    expect(response.body.code).toBe('NOT_A_TEACHER');
  });
});
