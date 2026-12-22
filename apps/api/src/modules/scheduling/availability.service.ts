import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { findWindowProblems } from './domain/availability';
import type { WindowProblem } from './domain/availability';
import type { AvailabilityWindow } from './domain/recurrence';
import { AvailabilityWindowRecord } from './entities/availability-window.entity';
import { lessonErrors } from './lesson.errors';
import { lessonsLockKey } from './lessons-lock';

const PROBLEM_MESSAGES: Record<WindowProblem['code'], string> = {
  EMPTY_WINDOW: 'endTime must be after startTime',
  WINDOWS_OVERLAP: 'overlaps another window of the same weekday',
};

const toWallClock = (time: string) => time.slice(0, 'HH:mm'.length);

@Injectable()
export class AvailabilityService {
  constructor(private readonly dataSource: DataSource) {}

  /** By weekday and start time, as the teacher saved them. */
  async list(
    teacherId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<AvailabilityWindow[]> {
    const found = await this.windows(manager).find(teacherId, {
      order: { weekday: 'ASC', startTime: 'ASC' },
    });
    return found.map(({ weekday, startTime, endTime }) => ({
      weekday,
      startTime: toWallClock(startTime),
      endTime: toWallClock(endTime),
    }));
  }

  async replace(teacherId: string, windows: AvailabilityWindow[]): Promise<AvailabilityWindow[]> {
    const [problem] = findWindowProblems(windows);
    if (problem) {
      throw lessonErrors.invalid(`windows.${problem.index}`, PROBLEM_MESSAGES[problem.code]);
    }
    await runInTransaction(this.dataSource, async (manager) => {
      await lockForTransaction(manager, lessonsLockKey(teacherId));
      const repository = this.windows(manager);
      for (const { id } of await repository.find(teacherId)) await repository.delete(teacherId, id);
      for (const { weekday, startTime, endTime } of windows) {
        await repository.save(teacherId, { weekday, startTime, endTime });
      }
    });
    return this.list(teacherId);
  }

  private windows(manager: EntityManager): TenantRepository<AvailabilityWindowRecord> {
    return new TenantRepository(manager.getRepository(AvailabilityWindowRecord));
  }
}
