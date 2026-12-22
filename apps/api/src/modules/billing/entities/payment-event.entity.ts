import { Column, Entity, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { GatewayEvent } from '../payment-gateway.port';

/** The parsed event, not the provider's body, which may carry the payer's data. */
export type PaymentEventPayload = Pick<GatewayEvent, 'externalChargeId' | 'type'> & {
  occurredAt: string;
};

/** One webhook event of a gateway, stored once however often it is delivered. */
@Entity('payment_events')
@Unique('payment_events_gateway_external_event_id_key', ['gateway', 'externalEventId'])
export class PaymentEvent extends BaseEntity {
  @Column({ type: 'text' })
  gateway!: string;

  @Column({ type: 'text' })
  externalEventId!: string;

  @Column({ type: 'jsonb' })
  payload!: PaymentEventPayload;

  @Column({ type: 'timestamptz', nullable: true })
  processedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  error!: string | null;
}
