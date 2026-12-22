import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { runInTransaction } from '../../common/db';
import { PaymentEvent } from './entities/payment-event.entity';

export type InboxEvent = Pick<PaymentEvent, 'gateway' | 'externalEventId' | 'payload'>;

type FirstDelivery = (eventId: string, tx: EntityManager) => Promise<void>;
/** Returns the error code to keep with the event, or null. */
type Apply = (payload: object, tx: EntityManager) => Promise<string | null>;

/** The webhook events of every gateway, deduplicated by `(gateway, externalEventId)`. */
@Injectable()
export class PaymentEventInbox {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  /** `onFirstDelivery` shares the transaction. A delivery seen before stores and runs nothing. */
  receive(event: InboxEvent, onFirstDelivery: FirstDelivery): Promise<void> {
    return runInTransaction(this.dataSource, async (tx) => {
      const inserted = await tx
        .createQueryBuilder()
        .insert()
        .into(PaymentEvent)
        .values(event)
        .orIgnore()
        .returning('id')
        .updateEntity(false)
        .execute();
      const [row] = inserted.raw as { id: string }[];
      if (row) await onFirstDelivery(row.id, tx);
    });
  }

  /** Applies an event once: its effects and the processed mark commit together. */
  consume(eventId: string, apply: Apply): Promise<void> {
    return runInTransaction(this.dataSource, async (tx) => {
      const lock = { mode: 'pessimistic_write' as const };
      const event = await tx.findOne(PaymentEvent, { where: { id: eventId }, lock });
      if (!event || event.processedAt) return;
      const error = await apply(event.payload, tx);
      await tx.update(PaymentEvent, { id: eventId }, { processedAt: this.clock.now(), error });
    });
  }
}
