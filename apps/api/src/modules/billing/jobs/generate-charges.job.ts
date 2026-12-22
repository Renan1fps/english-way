import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { JobHandler, JobHeartbeats } from '../../../common/jobs';
import type { CronPayload } from '../../../common/jobs';
import { ContractsService, localDateOf } from '../../contracts';
import { ChargeGenerationService } from '../charge-generation.service';
import { monthInstants, previousMonth } from '../domain/billing-periods';

declare module '../../../common/jobs' {
  interface JobPayloads {
    'charges.generate': CronPayload;
  }
}

@Injectable()
export class GenerateChargesJob {
  constructor(
    private readonly generation: ChargeGenerationService,
    private readonly contracts: ContractsService,
    private readonly heartbeats: JobHeartbeats,
    private readonly logger: PinoLogger,
  ) {}

  /**
   * Daily at 06:00 in Brasília. One contract that fails does not hold back the others; the job
   * still fails, and retries.
   */
  @JobHandler('charges.generate', { cron: '0 6 * * *' })
  async generate({ scheduledFor }: CronPayload): Promise<void> {
    const at = new Date(scheduledFor);
    const failures: unknown[] = [];
    let created = 0;
    for (const contract of await this.contracts.listBillable(endedSince(at))) {
      try {
        created += await this.generation.generate(contract, at);
      } catch (error) {
        this.logger.error({ contractId: contract.id, err: error }, 'Charge generation failed');
        failures.push(error);
      }
    }
    this.logger.info({ scheduledFor, created, failed: failures.length }, 'Generated charges');
    if (failures.length > 0) {
      throw new AggregateError(failures, `Charge generation failed for ${failures.length}`);
    }
    const period = localDateOf(at, 'America/Sao_Paulo');
    await this.heartbeats.record({ job: 'charges.generate', period });
  }
}

/** The start of last month: a contract that ended since may still have lessons to charge. */
function endedSince(at: Date): string {
  const period = previousMonth(at.toISOString().slice(0, 'YYYY-MM-DD'.length));
  return monthInstants(period, 'utc').from.toISOString().slice(0, 'YYYY-MM-DD'.length);
}
