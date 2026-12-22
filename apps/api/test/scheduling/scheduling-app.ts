import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import type { DataSource } from 'typeorm';
import type { FixedClock } from '../../src/common/clock';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import type { JobPayloads } from '../../src/common/jobs';
import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, runJob, signIn, truncateAll } from '../utils';

export const API = '/api/v1/teacher';
/** A Friday, 09:00 for the teacher, who is in America/Sao_Paulo. */
export const NOW = '2027-01-15T12:00:00Z';

export type SchedulingApp = {
  app: NestExpressApplication;
  clock: FixedClock;
  dataSource: DataSource;
  jobs: RecordingJobsService;
};

export async function createSchedulingApp(): Promise<SchedulingApp> {
  const jobs = new RecordingJobsService();
  const created = await createTestApp({ providers: [{ provide: JobsService, useValue: jobs }] });
  return { ...created, jobs };
}

export async function signUpTeacher({ app, dataSource }: SchedulingApp) {
  const user = await createUser(dataSource);
  const teacherId = (await createTeacher(dataSource, { userId: user.id })).id;
  const agent: TestAgent = await signIn(app, user.email);
  const studentId = (await createStudent(dataSource, { teacherId })).id;
  return { teacherId, studentId, agent };
}

export async function reset(context: SchedulingApp) {
  await truncateAll();
  context.clock.set(NOW);
  context.jobs.jobs.length = 0;
  return signUpTeacher(context);
}

/** Runs what was enqueued, as the worker would. */
export async function drainJobs({ app, jobs }: SchedulingApp): Promise<void> {
  for (const { data } of jobs.jobs.splice(0)) {
    await runJob(
      app,
      'lessons.generate-recurring',
      data as JobPayloads['lessons.generate-recurring'],
    );
  }
}

export function lessonsOf({ dataSource }: SchedulingApp, contractId: string): Promise<Lesson[]> {
  return dataSource
    .getRepository(Lesson)
    .find({ where: { contractId }, order: { startsAt: 'ASC' } });
}
