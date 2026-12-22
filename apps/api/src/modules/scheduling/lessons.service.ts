import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { Clock } from '../../common/clock';
import { isUniqueViolation, lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { ContractsService } from '../contracts';
import { StudentsService } from '../students';
import { AvailabilityService } from './availability.service';
import { mergeAdjacentWindows } from './domain/availability';
import type { AvailabilityWindow, Interval } from './domain/recurrence';
import { Lesson } from './entities/lesson.entity';
import { LessonHooks } from './lesson-events';
import { lessonErrors } from './lesson.errors';
import { toLessonSummary } from './lesson.mapper';
import type { LessonSummary } from './lesson.mapper';
import { lessonsLockKey } from './lessons-lock';
import { takePackCredit } from './pack-lesson';

const START_CONSTRAINT = 'lessons_contract_id_starts_at_key';
const MINUTE_MS = 60_000;

/** `from` is included and `to` is not. */
export type LessonPeriod = { from: Date; to: Date };

export type LessonFilter = LessonPeriod & { studentId?: string };

export type CompletedFilter = LessonFilter & { contractId?: string };

export type NewLesson = {
  studentId: string;
  startsAt: Date;
  durationMin: number;
  contractId?: string | null;
  meetingUrl?: string | null;
  isMakeup?: boolean;
};

export type LessonChanges = {
  startsAt?: Date;
  durationMin?: number;
  meetingUrl?: string | null;
};

export type AttendanceWarning = 'NO_CREDITS';

export type AttendanceResult = { lesson: LessonSummary; warnings: AttendanceWarning[] };

type Attendance = { lessonId: string; status: 'completed' | 'no_show' };

type Slot = { id?: string; startsAt: Date; durationMin: number };

function changesSomething(lesson: Lesson, changes: LessonChanges): boolean {
  const { startsAt, durationMin, meetingUrl } = changes;
  if (startsAt !== undefined && startsAt.getTime() !== lesson.startsAt.getTime()) return true;
  if (durationMin !== undefined && durationMin !== lesson.durationMin) return true;
  return meetingUrl !== undefined && meetingUrl !== lesson.meetingUrl;
}

/** The lessons of a teacher. Another teacher's data behaves as missing. */
@Injectable()
export class LessonsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly students: StudentsService,
    private readonly contracts: ContractsService,
    private readonly availability: AvailabilityService,
    private readonly hooks: LessonHooks,
    private readonly clock: Clock,
  ) {}

  async getForTeacher(teacherId: string, lessonId: string): Promise<LessonSummary> {
    const lessons = this.lessons(this.dataSource.manager);
    return toLessonSummary(await lessons.findOneOrFail(teacherId, lessonId));
  }

  /** Null when it no longer exists, as after its contract stopped calling for it. */
  async findForTeacher(teacherId: string, lessonId: string): Promise<LessonSummary | null> {
    const lessons = this.lessons(this.dataSource.manager);
    const [lesson] = await lessons.find(teacherId, { where: { id: lessonId } });
    return lesson ? toLessonSummary(lesson) : null;
  }

  /**
   * What the calendar sync learned about a lesson. The meeting link fills an empty one only. No
   * hooks run and the lesson does not count as edited.
   */
  async recordCalendarEvent(
    teacherId: string,
    lessonId: string,
    { calendarEventId, meetingUrl }: { calendarEventId: string | null; meetingUrl: string | null },
  ): Promise<void> {
    // TypeORM drops an empty condition, which would reach other teachers' lessons.
    if (!teacherId || !lessonId) throw new Error('A teacherId and a lessonId are required');
    const lessons = this.dataSource.getRepository(Lesson);
    const lesson = { id: lessonId, teacherId };
    await lessons.update(lesson, { calendarEventId });
    if (meetingUrl) await lessons.update({ ...lesson, meetingUrl: IsNull() }, { meetingUrl });
  }

  /** Lessons that start in the period, oldest first. */
  async list(teacherId: string, { from, to, studentId }: LessonFilter): Promise<LessonSummary[]> {
    if (studentId) await this.students.getForTeacher(teacherId, studentId);
    const query = this.lessons(this.dataSource.manager)
      .qb(teacherId, 'lesson')
      .andWhere('lesson.startsAt >= :from AND lesson.startsAt < :to', { from, to })
      .orderBy('lesson.startsAt', 'ASC');
    if (studentId) query.andWhere('lesson.studentId = :studentId', { studentId });
    return (await query.getMany()).map(toLessonSummary);
  }

  listForStudent(
    teacherId: string,
    studentId: string,
    period: LessonPeriod,
  ): Promise<LessonSummary[]> {
    return this.list(teacherId, { ...period, studentId });
  }

  /** Across all teachers, for reminders: the scheduled lessons that start in the period. */
  async listStartingBetween({ from, to }: LessonPeriod): Promise<LessonSummary[]> {
    const found = await this.dataSource
      .getRepository(Lesson)
      .createQueryBuilder('lesson')
      .where(`lesson.status = 'scheduled'`)
      .andWhere('lesson.startsAt >= :from AND lesson.startsAt < :to', { from, to })
      .orderBy('lesson.startsAt', 'ASC')
      .getMany();
    return found.map(toLessonSummary);
  }

  /** Scheduled lessons that have ended and wait for the teacher to say what happened. */
  async listPendingConfirmation(teacherId: string): Promise<LessonSummary[]> {
    const pending = await this.lessons(this.dataSource.manager)
      .qb(teacherId, 'lesson')
      .andWhere(`lesson.status = 'scheduled'`)
      .andWhere(`lesson.startsAt + make_interval(mins => lesson.durationMin) <= :now`, {
        now: this.clock.now(),
      })
      .orderBy('lesson.startsAt', 'ASC')
      .getMany();
    return pending.map(toLessonSummary);
  }

  /** The time taken by lessons that were not canceled and reach into the period. */
  async getBusyIntervals(
    teacherId: string,
    from: Date,
    to: Date,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Interval[]> {
    const lessons = await this.takenBetween(manager, teacherId, { from, to });
    return lessons.map(({ startsAt, durationMin }) => ({
      startsAt,
      endsAt: new Date(startsAt.getTime() + durationMin * MINUTE_MS),
    }));
  }

  /** With back-to-back windows joined: a lesson may run from one into the next. */
  async getAvailabilityWindows(teacherId: string): Promise<AvailabilityWindow[]> {
    return mergeAdjacentWindows(await this.availability.list(teacherId));
  }

  async countCompletedInPeriod(teacherId: string, filter: CompletedFilter): Promise<number> {
    const { from, to, studentId, contractId } = filter;
    const query = this.lessons(this.dataSource.manager)
      .qb(teacherId, 'lesson')
      .andWhere(`lesson.status = 'completed'`)
      .andWhere('lesson.startsAt >= :from AND lesson.startsAt < :to', { from, to });
    if (studentId) query.andWhere('lesson.studentId = :studentId', { studentId });
    if (contractId) query.andWhere('lesson.contractId = :contractId', { contractId });
    return query.getCount();
  }

  /** The lessons of a contract that are charged: completed, or counted as given. */
  async listCountedAsGiven(
    teacherId: string,
    { contractId, from, to }: LessonPeriod & { contractId: string },
  ): Promise<{ id: string; startsAt: Date }[]> {
    const lessons = await this.lessons(this.dataSource.manager)
      .qb(teacherId, 'lesson')
      .andWhere('lesson.contractId = :contractId', { contractId })
      .andWhere('lesson.startsAt >= :from AND lesson.startsAt < :to', { from, to })
      .andWhere(`lesson.status = 'completed' OR lesson.countsAsGiven`)
      .getMany();
    return lessons.map(({ id, startsAt }) => ({ id, startsAt }));
  }

  /** Availability is not enforced here: whoever books for a student checks it first. */
  async createLesson(
    teacherId: string,
    input: NewLesson,
    tx?: EntityManager,
  ): Promise<LessonSummary> {
    await this.students.getForTeacher(teacherId, input.studentId);
    const contract = await this.contractOf(teacherId, input);
    const columns = {
      ...input,
      contractId: contract?.id ?? null,
      meetingUrl: input.meetingUrl ?? contract?.defaultMeetingUrl ?? null,
    };
    return this.insertLesson(teacherId, columns, tx);
  }

  /** `createLesson` without its reads, for a caller that did them before taking a lock. */
  insertLesson(teacherId: string, columns: NewLesson, tx?: EntityManager): Promise<LessonSummary> {
    return this.writing(teacherId, tx, async (manager) => {
      await this.assertFree(manager, teacherId, columns);
      const lesson = await this.lessons(manager).save(teacherId, columns);
      const saved = toLessonSummary(
        await this.lessons(manager).findOneOrFail(teacherId, lesson.id),
      );
      await this.hooks.onScheduled(saved, manager);
      return saved;
    });
  }

  /**
   * The lesson was given. Uses a pack credit once; with none left it still completes and warns.
   * Only a scheduled lesson: 409 `LESSON_NOT_SCHEDULED` otherwise.
   */
  complete(teacherId: string, lessonId: string, tx?: EntityManager): Promise<AttendanceResult> {
    return this.attend(teacherId, { lessonId, status: 'completed' }, tx);
  }

  /** The student did not come, which counts as given. */
  markNoShow(teacherId: string, lessonId: string): Promise<AttendanceResult> {
    return this.attend(teacherId, { lessonId, status: 'no_show' });
  }

  private async attend(
    teacherId: string,
    { lessonId, status }: Attendance,
    tx?: EntityManager,
  ): Promise<AttendanceResult> {
    return this.writing(teacherId, tx, async (manager) => {
      const lesson = await this.lessons(manager).findOneOrFail(teacherId, lessonId);
      if (lesson.status !== 'scheduled') throw lessonErrors.notScheduled();
      const isPack = await this.contracts.isPack(teacherId, lesson.contractId, manager);
      Object.assign(lesson, { status, countsAsGiven: true });
      const saved = toLessonSummary(await this.lessons(manager).save(teacherId, lesson));
      const isCovered = !isPack || (await takePackCredit(this.contracts, saved, manager));
      return { lesson: saved, warnings: isCovered ? [] : ['NO_CREDITS'] };
    });
  }

  async reschedule(
    teacherId: string,
    lessonId: string,
    changes: LessonChanges,
  ): Promise<LessonSummary> {
    return this.writing(teacherId, undefined, async (manager) => {
      const lesson = await this.lessons(manager).findOneOrFail(teacherId, lessonId);
      if (lesson.status !== 'scheduled') throw lessonErrors.notScheduled();
      if (!changesSomething(lesson, changes)) return toLessonSummary(lesson);
      const { startsAt = lesson.startsAt, durationMin = lesson.durationMin } = changes;
      const isMoved =
        startsAt.getTime() !== lesson.startsAt.getTime() || durationMin !== lesson.durationMin;
      if (isMoved)
        await this.assertFree(manager, teacherId, { id: lessonId, startsAt, durationMin });
      const meetingUrl = changes.meetingUrl === undefined ? lesson.meetingUrl : changes.meetingUrl;
      Object.assign(lesson, { startsAt, durationMin, meetingUrl, editedAt: this.clock.now() });
      const saved = toLessonSummary(await this.lessons(manager).save(teacherId, lesson));
      await this.hooks.onRescheduled(saved, manager);
      return saved;
    });
  }

  private async contractOf(teacherId: string, { contractId, studentId }: NewLesson) {
    if (!contractId) return null;
    const contract = await this.contracts.getContract(teacherId, contractId);
    if (contract.studentId !== studentId) throw lessonErrors.contractNotFound();
    return contract;
  }

  private async assertFree(manager: EntityManager, teacherId: string, slot: Slot): Promise<void> {
    const to = new Date(slot.startsAt.getTime() + slot.durationMin * MINUTE_MS);
    const taken = await this.takenBetween(manager, teacherId, { from: slot.startsAt, to });
    if (taken.some((lesson) => lesson.id !== slot.id)) throw lessonErrors.slotUnavailable();
  }

  private takenBetween(
    manager: EntityManager,
    teacherId: string,
    { from, to }: LessonPeriod,
  ): Promise<Lesson[]> {
    return this.lessons(manager)
      .qb(teacherId, 'lesson')
      .andWhere(`lesson.status <> 'canceled'`)
      .andWhere('lesson.startsAt < :to', { to })
      .andWhere(`lesson.startsAt + make_interval(mins => lesson.durationMin) > :from`, { from })
      .orderBy('lesson.startsAt', 'ASC')
      .getMany();
  }

  /** In the caller's transaction or a new one, holding the teacher's lock. */
  private async writing<T>(
    teacherId: string,
    tx: EntityManager | undefined,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const locked = async (manager: EntityManager) => {
      await lockForTransaction(manager, lessonsLockKey(teacherId));
      return work(manager);
    };
    try {
      return await (tx ? locked(tx) : runInTransaction(this.dataSource, locked));
    } catch (error) {
      // A canceled lesson still holds its contract's start time.
      if (isUniqueViolation(error, START_CONSTRAINT)) throw lessonErrors.slotUnavailable();
      throw error;
    }
  }

  private lessons(manager: EntityManager): TenantRepository<Lesson> {
    return new TenantRepository(manager.getRepository(Lesson));
  }
}
