import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource, DeepPartial, EntityTarget, ObjectLiteral } from 'typeorm';
import { CryptoService } from '../../src/common/crypto';
import { Charge } from '../../src/modules/billing/entities/charge.entity';
import { TeacherPaymentAccount } from '../../src/modules/billing/entities/teacher-payment-account.entity';
import { CalendarConnection } from '../../src/modules/calendar/entities/calendar-connection.entity';
import { ContractPause } from '../../src/modules/contracts/entities/contract-pause.entity';
import { CreditEntry } from '../../src/modules/contracts/entities/credit-entry.entity';
import { LessonLog } from '../../src/modules/lesson-logs/entities/lesson-log.entity';
import { LogItem } from '../../src/modules/lesson-logs/entities/log-item.entity';
import { Material } from '../../src/modules/materials/entities/material.entity';
import { AvailabilityWindowRecord } from '../../src/modules/scheduling/entities/availability-window.entity';
import { MakeupCredit } from '../../src/modules/scheduling/entities/makeup-credit.entity';
import { Subscription } from '../../src/modules/subscriptions/entities/subscription.entity';
import { createContract } from '../factories/contract.factory';
import { createLesson } from '../factories/lesson.factory';
import { createStudent } from '../factories/student.factory';
import { createTeacher } from '../factories/teacher.factory';
import { createUser } from '../factories/user.factory';
import { signIn } from './sign-in';

function insert<T extends ObjectLiteral>(
  dataSource: DataSource,
  entity: EntityTarget<T>,
  values: DeepPartial<T>,
): Promise<T> {
  const repository = dataSource.getRepository(entity);
  return repository.save(repository.create(values));
}

async function seedPeople(dataSource: DataSource) {
  const user = await createUser(dataSource);
  const teacher = await createTeacher(dataSource, { userId: user.id });
  const studentUser = await createUser(dataSource);
  const student = await createStudent(dataSource, {
    teacherId: teacher.id,
    userId: studentUser.id,
    email: studentUser.email,
    name: 'Bruno Lima',
  });
  return { user, teacher, studentUser, student };
}

async function seedLessons(dataSource: DataSource, teacherId: string, studentId: string) {
  const owner = { teacherId, studentId };
  const contract = await createContract(dataSource, owner);
  const pause = await insert(dataSource, ContractPause, {
    teacherId,
    contractId: contract.id,
    fromDate: '2027-03-01',
    untilDate: '2027-03-05',
  });
  const lesson = await createLesson(dataSource, { ...owner, contractId: contract.id });
  const credit = await insert(dataSource, CreditEntry, {
    ...owner,
    contractId: contract.id,
    delta: -1,
    reason: 'consumed',
    lessonId: lesson.id,
  });
  const log = await insert(dataSource, LessonLog, {
    ...owner,
    lessonId: lesson.id,
    topic: 'Travel',
    notesPrivate: 'private note',
  });
  await insert(dataSource, LogItem, {
    ...owner,
    lessonLogId: log.id,
    kind: 'vocabulary',
    content: 'boarding pass',
    position: 0,
  });
  const makeup = await insert(dataSource, MakeupCredit, {
    ...owner,
    sourceLessonId: lesson.id,
    expiresAt: new Date('2027-03-01T00:00:00Z'),
    monthKey: '2027-01',
    grantedBy: 'manual' as never,
  });
  await insert(dataSource, AvailabilityWindowRecord, {
    teacherId,
    weekday: 1,
    startTime: '08:00',
    endTime: '12:00',
  });
  return { contract, pause, lesson, credit, makeup };
}

async function seedMoneyAndFiles(
  app: NestExpressApplication,
  dataSource: DataSource,
  owner: { teacherId: string; studentId: string; lessonId: string },
) {
  const { teacherId, studentId, lessonId } = owner;
  const storageKey = `teachers/${teacherId}/materials/11111111-1111-4111-8111-111111111111/a.pdf`;
  const material = await insert(dataSource, Material, {
    teacherId,
    studentId,
    lessonId,
    kind: 'file',
    title: 'Aula 1',
    storageKey,
    mime: 'application/pdf',
    sizeBytes: 10,
  });
  const common = { teacherId, studentId, collectionMode: 'offline', kind: 'one_off' } as const;
  const charge = await insert(dataSource, Charge, {
    ...common,
    amountCents: 40000,
    dueOn: '2027-01-20',
    description: 'Mensalidade de Bruno Lima',
  });
  await insert(dataSource, Charge, {
    ...common,
    amountCents: 5000,
    dueOn: '2027-01-10',
    description: 'Material de Bruno Lima',
    status: 'paid',
    paidVia: 'offline',
    paidAt: new Date('2027-01-10T12:00:00Z'),
  });
  await insert(dataSource, CalendarConnection, {
    teacherId,
    refreshTokenEncrypted: app.get(CryptoService).encrypt('refresh-token'),
  });
  await insert(dataSource, TeacherPaymentAccount, {
    teacherId,
    gateway: 'fake',
    externalAccountId: `acc_${teacherId}`,
    status: 'active',
  });
  await insert(dataSource, Subscription, {
    teacherId,
    plan: 'profissional',
    status: 'active',
    gateway: 'fake',
    gatewaySubscriptionId: `sub_${teacherId}`,
  });
  return { material, storageKey, charge };
}

/** A teacher with a row in every table of tenant data, and one student with an account. */
export async function seedTenant(app: NestExpressApplication, dataSource: DataSource) {
  const people = await seedPeople(dataSource);
  const teacherId = people.teacher.id;
  const studentId = people.student.id;
  const lessons = await seedLessons(dataSource, teacherId, studentId);
  const owner = { teacherId, studentId, lessonId: lessons.lesson.id };
  const rest = await seedMoneyAndFiles(app, dataSource, owner);
  const agent = await signIn(app, people.user.email);
  const studentAgent = await signIn(app, people.studentUser.email);
  return { ...people, ...lessons, ...rest, teacherId, studentId, agent, studentAgent };
}

export type Tenant = Awaited<ReturnType<typeof seedTenant>>;
