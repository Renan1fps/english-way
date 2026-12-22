import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { Clock } from '../../common/clock';
import { JobHandler } from '../../common/jobs';
import type { JobPayloads } from '../../common/jobs';
import { ContractsService, GENERATE_LESSONS_JOB } from '../contracts';
import { RecurringLessonsService } from './recurring-lessons.service';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class GenerateRecurringJob {
  constructor(
    private readonly lessons: RecurringLessonsService,
    private readonly contracts: ContractsService,
    private readonly clock: Clock,
    private readonly logger: PinoLogger,
  ) {}

  /** For the contract that changed, or daily at 03:00 in Brasília for every scheduled one. */
  @JobHandler(GENERATE_LESSONS_JOB, { cron: '0 3 * * *' })
  async generate({ contractId, pauseId }: JobPayloads[typeof GENERATE_LESSONS_JOB]): Promise<void> {
    if (contractId) return this.lessons.sync({ contractId, pauseId });
    await this.generateAll();
  }

  /** One contract that fails does not hold back the others; the job still fails, and retries. */
  private async generateAll(): Promise<void> {
    // A day early, so that no timezone is still on a contract's last day.
    const yesterday = new Date(this.clock.now().getTime() - DAY_MS).toISOString().slice(0, 10);
    const failures: unknown[] = [];
    for (const { id: contractId } of await this.contracts.listScheduled(yesterday)) {
      try {
        await this.lessons.sync({ contractId });
      } catch (error) {
        this.logger.error({ contractId, err: error }, 'Lesson generation failed');
        failures.push(error);
      }
    }
    if (failures.length > 0) {
      throw new AggregateError(failures, `Lesson generation failed for ${failures.length}`);
    }
  }
}
