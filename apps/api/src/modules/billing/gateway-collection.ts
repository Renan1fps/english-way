import type { EntityManager } from 'typeorm';
import type { Charge } from './entities/charge.entity';

/** Collection through the payment platform, as the rest of billing sees it. */
export abstract class GatewayCollection {
  /** Runs in the `charges.create-at-gateway` job, so the charge may have been settled since. */
  abstract createCharge(chargeId: string): Promise<void>;

  /**
   * A charge that exists at the gateway was settled or canceled here. Runs inside that
   * transaction: enqueue the outbound call with `tx`.
   */
  abstract cancelCharge(charge: Charge, tx: EntityManager): Promise<void>;
}
