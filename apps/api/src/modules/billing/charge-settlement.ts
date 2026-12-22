import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { runInTransaction } from '../../common/db';
import { transitionCharge } from './domain/charge-status';
import type { ChargeEvent, ChargeTransition } from './domain/charge-status';
import { Charge } from './entities/charge.entity';
import { GatewayCollection } from './gateway-collection';

export type Settlement = {
  event: Extract<ChargeEvent, 'pay' | 'cancel'>;
  changes?: Partial<Pick<Charge, 'paidAt' | 'paidVia' | 'gateway'>>;
};

export type SettlementOutcome =
  { ok: true; charge: Charge } | Extract<ChargeTransition, { ok: false }>;

/** Pays or cancels a charge, one change at a time. */
@Injectable()
export class ChargeSettlement {
  constructor(
    private readonly dataSource: DataSource,
    private readonly gateway: GatewayCollection,
  ) {}

  apply(
    { id, teacherId }: Pick<Charge, 'id' | 'teacherId'>,
    { event, changes }: Settlement,
  ): Promise<SettlementOutcome> {
    return runInTransaction(this.dataSource, async (manager) => {
      const charge = await manager.findOneOrFail(Charge, {
        where: { id, teacherId },
        lock: { mode: 'pessimistic_write' },
      });
      const transition = transitionCharge(charge.status, event);
      if (!transition.ok) return transition;
      Object.assign(charge, changes, { status: transition.status, gatewayError: null });
      const saved = await manager.save(charge);
      // A payment made at the gateway leaves nothing there to cancel.
      if (saved.gatewayChargeId && saved.paidVia !== 'platform') {
        await this.gateway.cancelCharge(saved, manager);
      }
      return { ok: true as const, charge: saved };
    });
  }
}
