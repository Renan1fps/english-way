import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { ChargeSummary } from './charge.mapper';

/**
 * What other modules may react to, such as notifications. Each call runs inside the transaction
 * of the change: enqueue with `tx`, and a rejection rolls the change back.
 */
export interface ChargeEvents {
  onCreated(charge: ChargeSummary, tx: EntityManager): void | Promise<void>;
}

/** Register listeners from `onModuleInit`. With none, every event is a no-op. */
@Injectable()
export class ChargeHooks implements ChargeEvents {
  private readonly listeners: Partial<ChargeEvents>[] = [];

  register(listener: Partial<ChargeEvents>): void {
    this.listeners.push(listener);
  }

  async onCreated(charge: ChargeSummary, tx: EntityManager): Promise<void> {
    for (const listener of this.listeners) await listener.onCreated?.(charge, tx);
  }
}
