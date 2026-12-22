import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, MoreThanOrEqual } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { ContractsService } from '../contracts';
import type { ContractSummary, LessonSyncRequest } from '../contracts';
import { TeachersService } from '../teachers';
import { planReconcile } from './domain/reconcile';
import { expandSlots } from './domain/recurrence';
import type { DateRange, Occurrence } from './domain/recurrence';
import { Lesson } from './entities/lesson.entity';
import { LessonHooks } from './lesson-events';
import { toLessonSummary } from './lesson.mapper';
import { lessonsLockKey } from './lessons-lock';

const WEEKS_AHEAD = 8;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MINUTE_MS = 60_000;

type Target = {
  contract: ContractSummary;
  timezone: string;
  newPause: DateRange | null;
  occurrences: Occurrence[];
  now: Date;
};

/**
 * Keeps a contract's future lessons in step with its slots, end date and pauses. Safe to repeat:
 * a slot occurrence that already has a lesson, even a canceled or moved one, gets no other.
 */
@Injectable()
export class RecurringLessonsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly contracts: ContractsService,
    private readonly teachers: TeachersService,
    private readonly hooks: LessonHooks,
    private readonly clock: Clock,
  ) {}

  async sync(request: LessonSyncRequest): Promise<void> {
    const ref = await this.contracts.findRef(request.contractId);
    if (!ref) return;
    await runInTransaction(this.dataSource, async (manager) => {
      await lockForTransaction(manager, lessonsLockKey(ref.teacherId));
      // Read under the lock, so that a run cannot apply terms older than the previous one did.
      const target = await this.loadTarget(ref.teacherId, request, manager);
      await this.reconcile(manager, target);
      await this.insertMissing(manager, target);
    });
  }

  private async loadTarget(
    teacherId: string,
    { contractId, pauseId }: LessonSyncRequest,
    manager: EntityManager,
  ): Promise<Target> {
    const contract = await this.contracts.getContract(teacherId, contractId, manager);
    const pauses = await this.contracts.getPauses(teacherId, contractId, manager);
    const timezone = await this.teachers.getTimezone(teacherId, manager);
    const now = this.clock.now();
    const added = pauses.find((pause) => pause.id === pauseId);
    const occurrences = expandSlots({
      slots: contract.slots ?? [],
      timezone,
      rangeStart: now,
      rangeEnd: new Date(now.getTime() + WEEKS_AHEAD * WEEK_MS),
      startsOn: contract.startsOn,
      endsOn: contract.endsOn,
      pauses: pauses.map(({ fromDate, untilDate }) => ({ from: fromDate, until: untilDate })),
    });
    const newPause = added ? { from: added.fromDate, until: added.untilDate } : null;
    return { contract, timezone, newPause, occurrences, now };
  }

  private async reconcile(manager: EntityManager, target: Target): Promise<void> {
    const { contract, occurrences, newPause, timezone, now } = target;
    const lessons = new TenantRepository(manager.getRepository(Lesson));
    const { teacherId, defaultMeetingUrl: meetingUrl } = contract;
    const booked = await lessons.find(teacherId, {
      where: { contractId: contract.id, startsAt: MoreThanOrEqual(now) },
    });
    const input = { lessons: booked, occurrences, newPause, meetingUrl, timezone, now };
    const { obsolete, toCancel, outdatedLink } = planReconcile(input);
    for (const lesson of obsolete) {
      await lessons.delete(teacherId, lesson.id);
      await this.hooks.onCanceled(toLessonSummary(lesson), manager);
    }
    for (const lesson of toCancel) {
      const cancellation = { status: 'canceled', canceledBy: 'teacher', canceledAt: now } as const;
      const saved = await lessons.save(teacherId, Object.assign(lesson, cancellation));
      await this.hooks.onCanceled(toLessonSummary(saved), manager);
    }
    for (const lesson of outdatedLink) {
      const saved = await lessons.save(teacherId, Object.assign(lesson, { meetingUrl }));
      await this.hooks.onRescheduled(toLessonSummary(saved), manager);
    }
  }

  private async insertMissing(manager: EntityManager, target: Target): Promise<void> {
    const { contract, occurrences } = target;
    if (occurrences.length === 0) return;
    const { teacherId, studentId, id: contractId, defaultMeetingUrl: meetingUrl } = contract;
    const rows = occurrences.map(({ startsAt, endsAt }) => ({
      ...{ teacherId, studentId, contractId, meetingUrl, startsAt, generatedFor: startsAt },
      durationMin: (endsAt.getTime() - startsAt.getTime()) / MINUTE_MS,
    }));
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(Lesson)
      .values(rows)
      .orIgnore()
      .returning('id')
      .execute();
    const ids = (result.raw as { id: string }[]).map((row) => row.id);
    const lessons = new TenantRepository(manager.getRepository(Lesson));
    const inserted = await lessons.find(teacherId, {
      where: { id: In(ids) },
      order: { startsAt: 'ASC' },
    });
    for (const lesson of inserted) {
      await this.hooks.onScheduled(toLessonSummary(lesson), manager);
    }
  }
}
