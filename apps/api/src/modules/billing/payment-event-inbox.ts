import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { Clock } from '../../common/clock';
import { runInTransaction } from '../../common/db';
import { PaymentEvent } from './entities/payment-event.entity';

export type InboxEvent = Pick<PaymentEvent, 'gateway' | 'externalEventId' | 'payload'>;

type Schedule = (eventId: string, tx: EntityManager) => Promise<void>;
/** Returns the error code to keep with the event, or null. */
type Apply = (payload: object, tx: EntityManager) => Promise<string | null>;

/** The webhook events of every gateway, deduplicated by `(gateway, externalEventId)`. */
@Injectable()
export class PaymentEventInbox {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  /**
   * `schedule` shares the transaction. A delivery seen before stores nothing, and schedules the
   * stored event again only while it is still unprocessed.
   */
  receive(event: InboxEvent, schedule: Schedule): Promise<void> {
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
      const eventId = row?.id ?? (await this.unprocessedId(event, tx));
      if (eventId) await schedule(eventId, tx);
    });
  }

  /** The events about a charge that could not be applied yet. */
  async listUnprocessed(
    { gateway, externalChargeId }: { gateway: string; externalChargeId: string },
    tx: EntityManager,
  ): Promise<string[]> {
    const found = await tx
      .createQueryBuilder(PaymentEvent, 'event')
      .where('event.gateway = :gateway', { gateway })
      .andWhere(`event.payload ->> 'externalChargeId' = :externalChargeId`, { externalChargeId })
      .andWhere('event.processedAt IS NULL')
      .getMany();
    return found.map((event) => event.id);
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

  private async unprocessedId({ gateway, externalEventId }: InboxEvent, tx: EntityManager) {
    const where = { gateway, externalEventId, processedAt: IsNull() };
    return (await tx.findOneBy(PaymentEvent, where))?.id;
  }
}
