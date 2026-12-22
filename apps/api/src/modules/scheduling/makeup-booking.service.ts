import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull, MoreThanOrEqual } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { PoliciesService } from '../policies';
import { TeachersService } from '../teachers';
import { AvailabilityService } from './availability.service';
import { mergeAdjacentWindows } from './domain/availability';
import { countDays, instantsOf } from './domain/date-range';
import { findOpenSlots, pickMakeupCredit } from './domain/makeup-booking';
import type { BookableCredit, BookingContext, OpenSlot } from './domain/makeup-booking';
import { expandAvailability } from './domain/recurrence';
import type { DateRange, Interval } from './domain/recurrence';
import { Lesson } from './entities/lesson.entity';
import { MakeupCredit } from './entities/makeup-credit.entity';
import { lessonErrors } from './lesson.errors';
import type { LessonSummary } from './lesson.mapper';
import { lessonsLockKey } from './lessons-lock';
import { LessonsService } from './lessons.service';
import type { StudentRef } from './makeups.service';

const MAX_RANGE_DAYS = 14;
const DEFAULT_DURATION_MIN = 60;
// No lesson is longer than a day, so what may clash with a slot of the period ends by then.
const LONGEST_LESSON_MS = 24 * 60 * 60 * 1000;

type Terms = StudentRef & { timezone: string; minNoticeHours: number };

/** Students booking make-ups inside their teacher's availability. */
@Injectable()
export class MakeupBookingService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly availability: AvailabilityService,
    private readonly lessons: LessonsService,
    private readonly policies: PoliciesService,
    private readonly teachers: TeachersService,
    private readonly clock: Clock,
  ) {}

  async findSlots(student: StudentRef, range: DateRange): Promise<OpenSlot[]> {
    const days = countDays(range);
    if (days < 1 || days > MAX_RANGE_DAYS) {
      const message = `to must be from 0 to ${MAX_RANGE_DAYS - 1} days after from`;
      throw lessonErrors.invalid('to', message);
    }
    const terms = await this.loadTerms(student);
    const period = instantsOf(range, terms.timezone);
    const context = await this.loadContext(this.dataSource.manager, terms, period);
    return findOpenSlots(context, period);
  }

  /** Holds the teacher's lock from the checks to the write, so a slot is booked only once. */
  async book(student: StudentRef, startsAt: Date): Promise<LessonSummary> {
    const { teacherId, studentId } = student;
    // Read before the lock, so that no other connection is needed while holding it.
    const terms = await this.loadTerms(student);
    return runInTransaction(this.dataSource, async (manager) => {
      await lockForTransaction(manager, lessonsLockKey(teacherId));
      const context = await this.loadContext(manager, terms, { startsAt, endsAt: startsAt });
      const choice = pickMakeupCredit(startsAt, context);
      if (!choice.ok) throw lessonErrors.makeupRefused(choice.code);
      const { id, durationMin, contractId, meetingUrl } = choice.credit;
      const columns = { studentId, startsAt, durationMin, contractId, meetingUrl, isMakeup: true };
      const lesson = await this.lessons.insertLesson(teacherId, columns, manager);
      const credits = new TenantRepository(manager.getRepository(MakeupCredit));
      await credits.save(teacherId, { id, usedByLessonId: lesson.id });
      return lesson;
    });
  }

  private async loadTerms({ teacherId, studentId }: StudentRef): Promise<Terms> {
    const policy = await this.policies.getEffective(teacherId, studentId);
    const timezone = await this.teachers.getTimezone(teacherId);
    return { teacherId, studentId, timezone, minNoticeHours: policy.cancellationNoticeHours };
  }

  private async loadContext(
    manager: EntityManager,
    terms: Terms,
    { startsAt, endsAt }: Interval,
  ): Promise<BookingContext> {
    const { teacherId, timezone, minNoticeHours } = terms;
    const until = new Date(endsAt.getTime() + LONGEST_LESSON_MS);
    const windows = mergeAdjacentWindows(await this.availability.list(teacherId, manager));
    return {
      now: this.clock.now(),
      minNoticeHours,
      credits: await this.unusedCredits(manager, terms),
      availability: expandAvailability(windows, timezone, startsAt, until),
      busy: await this.lessons.getBusyIntervals(teacherId, startsAt, until, manager),
      held: await new TenantRepository(manager.getRepository(Lesson)).find(teacherId, {
        where: { studentId: terms.studentId, startsAt: MoreThanOrEqual(startsAt) },
      }),
    };
  }

  private async unusedCredits(
    manager: EntityManager,
    { teacherId, studentId }: StudentRef,
  ): Promise<BookableCredit[]> {
    const credits = await new TenantRepository(manager.getRepository(MakeupCredit)).find(
      teacherId,
      { where: { studentId, usedByLessonId: IsNull() } },
    );
    const sources = await new TenantRepository(manager.getRepository(Lesson)).find(teacherId, {
      where: { id: In(credits.flatMap((credit) => credit.sourceLessonId ?? [])) },
    });
    return credits.map(({ id, expiresAt, sourceLessonId }) => {
      const source = sources.find((lesson) => lesson.id === sourceLessonId);
      return {
        ...{ id, expiresAt },
        durationMin: source?.durationMin ?? DEFAULT_DURATION_MIN,
        contractId: source?.contractId ?? null,
        meetingUrl: source?.meetingUrl ?? null,
      };
    });
  }
}
