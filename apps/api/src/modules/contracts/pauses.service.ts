import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { TeachersService } from '../teachers';
import { scheduleLockKey } from './advisory-lock';
import { contractErrors } from './contract.errors';
import { toPauseDto } from './contract.mapper';
import { localDateOf, periodsIntersect } from './domain/dates';
import type { ContractPauseDto } from './dto/contract.dto';
import type { CreatePauseDto } from './dto/pause.dto';
import { ContractPause } from './entities/contract-pause.entity';
import { Contract } from './entities/contract.entity';
import { LessonSyncRequests } from './lesson-sync-requests';

export type PauseRef = { teacherId: string; contractId: string; pauseId: string };

@Injectable()
export class PausesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly teachers: TeachersService,
    private readonly clock: Clock,
    private readonly lessons: LessonSyncRequests,
  ) {}

  add(
    { teacherId, contractId }: Omit<PauseRef, 'pauseId'>,
    { fromDate, untilDate }: CreatePauseDto,
  ): Promise<ContractPauseDto> {
    if (untilDate < fromDate) {
      const message = 'untilDate must not be before fromDate';
      throw contractErrors.invalidTerms([{ field: 'untilDate', message }]);
    }
    return runInTransaction(this.dataSource, async (manager) => {
      await lockForTransaction(manager, scheduleLockKey(teacherId));
      const contract = await this.contracts(manager).findOneOrFail(teacherId, contractId);
      if (contract.status !== 'active') throw contractErrors.notActive();
      const existing = await this.pauses(manager).find(teacherId, { where: { contractId } });
      const requested = { from: fromDate, until: untilDate };
      const isTaken = existing.some((pause) =>
        periodsIntersect(requested, { from: pause.fromDate, until: pause.untilDate }),
      );
      if (isTaken) throw contractErrors.pauseOverlap();
      const pause = { contractId, fromDate, untilDate };
      const saved = await this.pauses(manager).save(teacherId, pause);
      await this.lessons.requestSync(manager, { contractId, pauseId: saved.id });
      return toPauseDto(saved);
    });
  }

  /** Only a pause that has not started, by the teacher's calendar. */
  async remove({ teacherId, contractId, pauseId }: PauseRef): Promise<void> {
    await this.contracts(this.dataSource.manager).findOneOrFail(teacherId, contractId);
    const pauses = this.pauses(this.dataSource.manager);
    const pause = await pauses.findOneOrFail(teacherId, pauseId);
    if (pause.contractId !== contractId) throw contractErrors.pauseNotFound();
    const today = localDateOf(this.clock.now(), await this.teachers.getTimezone(teacherId));
    if (pause.fromDate <= today) throw contractErrors.pauseStarted();
    await runInTransaction(this.dataSource, async (manager) => {
      await this.pauses(manager).delete(teacherId, pauseId);
      await this.lessons.requestSync(manager, { contractId });
    });
  }

  private contracts(manager: EntityManager): TenantRepository<Contract> {
    return new TenantRepository(manager.getRepository(Contract));
  }

  private pauses(manager: EntityManager): TenantRepository<ContractPause> {
    return new TenantRepository(manager.getRepository(ContractPause));
  }
}
