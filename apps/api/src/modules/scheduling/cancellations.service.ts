import { Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { ContractsService } from '../contracts';
import { evaluateCancellation, monthKey, PoliciesService } from '../policies';
import type { CancellationOutcome, Policy } from '../policies';
import { TeachersService } from '../teachers';
import { cancellationMessage } from './domain/cancellation-message';
import type { CancellationFacts } from './domain/cancellation-message';
import type { LessonCanceler } from './domain/lesson';
import { Lesson } from './entities/lesson.entity';
import { MakeupCredit } from './entities/makeup-credit.entity';
import type { MakeupGrant } from './entities/makeup-credit.entity';
import { LessonHooks } from './lesson-events';
import { lessonErrors } from './lesson.errors';
import { toLessonSummary } from './lesson.mapper';
import type { LessonSummary } from './lesson.mapper';
import { lessonsLockKey } from './lessons-lock';
import { takePackCredit } from './pack-lesson';

export type CancelRequest = {
  teacherId: string;
  lessonId: string;
  canceledBy: LessonCanceler;
  reason?: string | null;
  /** The student who is canceling: any other student's lesson behaves as missing. */
  studentId?: string;
};

export type CancellationReport = Omit<CancellationFacts, 'canceledMakeup'> & { message: string };

export type CancellationResult = { lesson: LessonSummary; outcome: CancellationReport };

type Terms = { policy: Policy; timezone: string; isPack: boolean; now: Date };

type Cancellation = { lesson: Lesson; canceledBy: LessonCanceler; terms: Terms };

type MakeupEffect = Pick<CancellationFacts, 'makeupGranted' | 'makeupReturned' | 'makeupExpiresAt'>;

const NO_MAKEUP: MakeupEffect = {
  makeupGranted: false,
  makeupReturned: false,
  makeupExpiresAt: null,
};

/**
 * What canceling a lesson does, for teacher and student alike. A make-up lesson the student
 * cancels on time earns no new credit: the one it used is open again while it has not expired.
 * One the teacher cancels earns a new credit, like any other lesson.
 */
@Injectable()
export class CancellationsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly contracts: ContractsService,
    private readonly policies: PoliciesService,
    private readonly teachers: TeachersService,
    private readonly hooks: LessonHooks,
    private readonly clock: Clock,
  ) {}

  async cancel(request: CancelRequest): Promise<CancellationResult> {
    const { teacherId, canceledBy } = request;
    // Read before the lock, so that no other connection is needed while holding it.
    const terms = await this.loadTerms(await this.findLesson(this.dataSource.manager, request));
    return runInTransaction(this.dataSource, async (manager) => {
      await lockForTransaction(manager, lessonsLockKey(teacherId));
      const lesson = await this.findLesson(manager, request);
      if (lesson.status !== 'scheduled') throw lessonErrors.notCancelable();
      // A lesson that began is the teacher's to judge: the student cannot take it off the bill.
      if (canceledBy === 'student' && lesson.startsAt <= terms.now) {
        throw lessonErrors.notCancelable();
      }
      return this.apply(manager, { lesson, canceledBy, terms }, request.reason ?? null);
    });
  }

  private async apply(
    manager: EntityManager,
    cancellation: Cancellation,
    cancelReason: string | null,
  ): Promise<CancellationResult> {
    const { lesson, canceledBy, terms } = cancellation;
    const outcome = await this.evaluate(manager, cancellation);
    const countsAsGiven = outcome.kind === 'late' && outcome.countsAsGiven;
    const changes = { canceledBy, countsAsGiven, cancelReason, canceledAt: terms.now };
    const summary = await this.markCanceled(manager, lesson, changes);
    await this.settlePackCredit(manager, summary, { outcome, terms });
    const effect =
      outcome.kind === 'on_time'
        ? await this.settleMakeup(manager, cancellation, outcome)
        : NO_MAKEUP;
    await this.hooks.onCanceled(summary, manager);
    const facts = { kind: outcome.kind, countsAsGiven, ...effect };
    const { timezone } = terms;
    const canceledMakeup = lesson.isMakeup;
    const message = cancellationMessage({ ...facts, canceledBy, timezone, canceledMakeup });
    return { lesson: summary, outcome: { ...facts, message } };
  }

  private async findLesson(manager: EntityManager, request: CancelRequest): Promise<Lesson> {
    const { teacherId, lessonId, studentId } = request;
    const lessons = new TenantRepository(manager.getRepository(Lesson));
    const lesson = await lessons.findOneOrFail(teacherId, lessonId);
    if (studentId && lesson.studentId !== studentId) throw lessonErrors.lessonNotFound();
    return lesson;
  }

  private async loadTerms({ teacherId, studentId, contractId }: Lesson): Promise<Terms> {
    return {
      policy: await this.policies.getEffective(teacherId, studentId),
      timezone: await this.teachers.getTimezone(teacherId),
      isPack: await this.contracts.isPack(teacherId, contractId),
      now: this.clock.now(),
    };
  }

  private async evaluate(
    manager: EntityManager,
    { lesson, canceledBy, terms }: Cancellation,
  ): Promise<CancellationOutcome> {
    const credits = new TenantRepository(manager.getRepository(MakeupCredit));
    const grantedThisMonth = await credits.find(lesson.teacherId, {
      where: {
        studentId: lesson.studentId,
        grantedBy: 'policy',
        monthKey: monthKey(lesson.startsAt, terms.timezone),
      },
    });
    return evaluateCancellation({
      ...{ policy: terms.policy, canceledBy, canceledAt: terms.now },
      lessonStartsAt: lesson.startsAt,
      makeupsGrantedThisMonth: grantedThisMonth.length,
    });
  }

  private async markCanceled(
    manager: EntityManager,
    lesson: Lesson,
    changes: Pick<Lesson, 'canceledBy' | 'canceledAt' | 'cancelReason' | 'countsAsGiven'>,
  ): Promise<LessonSummary> {
    const lessons = new TenantRepository(manager.getRepository(Lesson));
    Object.assign(lesson, { ...changes, status: 'canceled' });
    return toLessonSummary(await lessons.save(lesson.teacherId, lesson));
  }

  private async settlePackCredit(
    manager: EntityManager,
    lesson: LessonSummary,
    { outcome, terms }: { outcome: CancellationOutcome; terms: Terms },
  ): Promise<void> {
    if (!terms.isPack) return;
    if (outcome.kind === 'late') {
      if (outcome.countsAsGiven) await takePackCredit(this.contracts, lesson, manager);
    } else if (outcome.refundsPackCredit) {
      await this.contracts.refundCredit(lesson.teacherId, { lessonId: lesson.id }, manager);
    }
  }

  private settleMakeup(
    manager: EntityManager,
    cancellation: Cancellation,
    { grantsMakeup }: { grantsMakeup: boolean },
  ): Promise<MakeupEffect> | MakeupEffect {
    const { lesson, canceledBy } = cancellation;
    if (lesson.isMakeup && canceledBy === 'student') return this.release(manager, cancellation);
    return grantsMakeup ? this.grant(manager, cancellation) : NO_MAKEUP;
  }

  private async grant(
    manager: EntityManager,
    { lesson, canceledBy, terms }: Cancellation,
  ): Promise<MakeupEffect> {
    const { teacherId, studentId, id: sourceLessonId, startsAt } = lesson;
    const { timezone, policy } = terms;
    const expiresAt = DateTime.fromJSDate(startsAt, { zone: timezone })
      .plus({ days: policy.makeupExpiryDays })
      .toJSDate();
    const grantedBy: MakeupGrant = canceledBy === 'teacher' ? 'teacher_cancel' : 'policy';
    await new TenantRepository(manager.getRepository(MakeupCredit)).save(teacherId, {
      ...{ studentId, sourceLessonId, expiresAt, grantedBy },
      monthKey: monthKey(startsAt, timezone),
    });
    return { makeupGranted: true, makeupReturned: false, makeupExpiresAt: expiresAt };
  }

  private async release(
    manager: EntityManager,
    { lesson, terms }: Cancellation,
  ): Promise<MakeupEffect> {
    const credits = new TenantRepository(manager.getRepository(MakeupCredit));
    const [used] = await credits.find(lesson.teacherId, {
      where: { usedByLessonId: lesson.id },
    });
    if (!used || used.expiresAt <= terms.now) return NO_MAKEUP;
    await credits.save(lesson.teacherId, Object.assign(used, { usedByLessonId: null }));
    return { makeupGranted: false, makeupReturned: true, makeupExpiresAt: used.expiresAt };
  }
}
