import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import type { DataSource, DeepPartial } from 'typeorm';
import type { FixedClock } from '../../src/common/clock';
import { JobsService, RecordingJobsService } from '../../src/common/jobs';
import { Charge } from '../../src/modules/billing/entities/charge.entity';
import { GatewayCollection } from '../../src/modules/billing/gateway-collection';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { createTestApp, runJob, signIn, truncateAll } from '../utils';

export const API = '/api/v1/teacher';
/** A Friday, 09:00 for the teacher, who is in America/Sao_Paulo. */
export const NOW = '2027-01-15T12:00:00Z';

export type BillingApp = {
  app: NestExpressApplication;
  clock: FixedClock;
  dataSource: DataSource;
  jobs: RecordingJobsService;
  gateway: { createCharge: jest.Mock; cancelCharge: jest.Mock };
};

export async function createBillingApp(): Promise<BillingApp> {
  const jobs = new RecordingJobsService();
  const gateway = { createCharge: jest.fn(), cancelCharge: jest.fn() };
  const providers = [
    { provide: JobsService, useValue: jobs },
    { provide: GatewayCollection, useValue: gateway },
  ];
  return { ...(await createTestApp({ providers })), jobs, gateway };
}

export async function signUpTeacher({ app, dataSource }: BillingApp) {
  const user = await createUser(dataSource);
  const teacherId = (await createTeacher(dataSource, { userId: user.id })).id;
  const agent: TestAgent = await signIn(app, user.email);
  const studentId = (await createStudent(dataSource, { teacherId })).id;
  return { teacherId, studentId, agent };
}

export async function reset(context: BillingApp) {
  await truncateAll();
  context.clock.set(NOW);
  context.jobs.jobs.length = 0;
  jest.clearAllMocks();
  return signUpTeacher(context);
}

export function generate({ app }: BillingApp, scheduledFor = NOW) {
  return runJob(app, 'charges.generate', { scheduledFor });
}

export function markOverdue({ app }: BillingApp, scheduledFor = NOW) {
  return runJob(app, 'charges.mark-overdue', { scheduledFor });
}

export function chargesOf({ dataSource }: BillingApp, teacherId: string): Promise<Charge[]> {
  return dataSource.getRepository(Charge).find({ where: { teacherId }, order: { dueOn: 'ASC' } });
}

type Owner = { teacherId: string; studentId: string };

export function createCharge(
  { dataSource }: BillingApp,
  overrides: DeepPartial<Charge> & Owner,
): Promise<Charge> {
  const repository = dataSource.getRepository(Charge);
  return repository.save(
    repository.create({
      amountCents: 40000,
      dueOn: '2027-01-20',
      description: 'Aula avulsa',
      collectionMode: 'offline',
      kind: 'one_off',
      ...overrides,
    }),
  );
}
