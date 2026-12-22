import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { AppConfig } from '../../common/config';
import { JobsService } from '../../common/jobs';
import type { CollectionMode } from '../contracts';
import { TeachersService } from '../teachers';
import { ChargeHooks } from './charge-hooks';
import { toChargeSummary } from './charge.mapper';
import { Charge } from './entities/charge.entity';
import { CREATE_AT_GATEWAY_JOB } from './jobs/create-at-gateway.job';

export type NewCharge = Pick<
  Charge,
  'teacherId' | 'studentId' | 'amountCents' | 'dueOn' | 'description' | 'kind'
> &
  Partial<Pick<Charge, 'contractId' | 'periodStart' | 'periodEnd'>> & {
    /** What the contract or the teacher asked for. */
    collectionMode: CollectionMode;
  };

/** The only place a charge is inserted. */
@Injectable()
export class ChargeIssuer {
  constructor(
    private readonly teachers: TeachersService,
    private readonly jobs: JobsService,
    private readonly hooks: ChargeHooks,
    private readonly config: AppConfig,
  ) {}

  /** Null when the contract already has a charge for that period. */
  async issue(tx: EntityManager, input: NewCharge): Promise<Charge | null> {
    const collectionMode = await this.collectionModeFor(input, tx);
    const inserted = await tx
      .createQueryBuilder()
      .insert()
      .into(Charge)
      .values({ ...input, collectionMode })
      .orIgnore()
      .returning('id')
      .updateEntity(false)
      .execute();
    const [row] = inserted.raw as { id: string }[];
    if (!row) return null;
    const charge = await tx.findOneByOrFail(Charge, { id: row.id });
    if (collectionMode === 'platform') {
      await this.jobs.enqueue(CREATE_AT_GATEWAY_JOB, { chargeId: charge.id }, { tx });
    }
    await this.hooks.onCreated(toChargeSummary(charge), tx);
    return charge;
  }

  private async collectionModeFor({ teacherId, collectionMode }: NewCharge, tx: EntityManager) {
    if (collectionMode !== 'platform' || !this.config.platformPaymentsEnabled) return 'offline';
    return (await this.teachers.hasPlatformPayments(teacherId, tx)) ? 'platform' : 'offline';
  }
}
