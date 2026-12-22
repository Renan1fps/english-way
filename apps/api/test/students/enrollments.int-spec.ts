import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { CurrentEnrollment, EnrollmentGuard, StudentsModule } from '../../src/modules/students';
import type { EnrollmentContext } from '../../src/modules/students';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, signIn, truncateAll } from '../utils';

const MISSING_ID = '99999999-9999-4999-8999-999999999999';

/** Stands for the student-area routes of later tasks. */
@Controller('student/enrollments/:sid/probe')
@UseGuards(EnrollmentGuard)
class ProbeController {
  @Get()
  read(@CurrentEnrollment() enrollment: EnrollmentContext): EnrollmentContext {
    return enrollment;
  }
}

@Module({ imports: [StudentsModule], controllers: [ProbeController] })
class ProbeModule {}

let app: NestExpressApplication;
let dataSource: DataSource;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp({ imports: [ProbeModule] }));
});

beforeEach(async () => {
  await truncateAll();
});

afterAll(async () => {
  await app.close();
});

const probe = (sid: string) => `/api/v1/student/enrollments/${sid}/probe`;

describe('EnrollmentGuard', () => {
  test('Deve entregar a matrícula do próprio usuário com o fuso do professor', async () => {
    const user = await createUser(dataSource);
    const teacher = await createTeacher(dataSource, { timezone: 'America/Manaus' });
    const student = await createStudent(dataSource, { teacherId: teacher.id, userId: user.id });
    const agent = await signIn(app, user.email);
    const response = await agent.get(probe(student.id)).expect(200);
    expect(response.body).toEqual({
      studentId: student.id,
      teacherId: teacher.id,
      userId: user.id,
      teacherTimezone: 'America/Manaus',
    });
  });

  test('Não deve revelar a matrícula de outro usuário', async () => {
    const user = await createUser(dataSource);
    const other = await createUser(dataSource);
    const foreign = await createStudent(dataSource, { userId: other.id });
    const unlinked = await createStudent(dataSource);
    const agent = await signIn(app, user.email);
    for (const id of [foreign.id, unlinked.id, MISSING_ID, 'not-a-uuid']) {
      const response = await agent.get(probe(id)).expect(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
  });

  test('Não deve aceitar quem não está logado', async () => {
    const response = await request(app.getHttpServer()).get(probe(MISSING_ID)).expect(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
  });
});

describe('GET /api/v1/student/enrollments', () => {
  test('Deve listar só as matrículas do usuário, uma por professor', async () => {
    const user = await createUser(dataSource);
    const first = await createStudent(dataSource, { userId: user.id });
    const second = await createStudent(dataSource, { userId: user.id, status: 'archived' });
    await createStudent(dataSource, { userId: (await createUser(dataSource)).id });
    const agent = await signIn(app, user.email);
    const response = await agent.get('/api/v1/student/enrollments').expect(200);
    expect(response.body).toEqual(
      [first, second].map(({ id, teacherId, status }) => ({
        studentId: id,
        teacherId,
        teacherName: 'Marina Duarte',
        teacherTimezone: 'America/Sao_Paulo',
        status,
        cefrLevel: null,
      })),
    );
  });
});
