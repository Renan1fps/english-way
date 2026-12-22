import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { PinoLogger } from 'nestjs-pino';
import { Clock } from '../../common/clock';
import { ChargesService } from './charges.service';
import { OPEN_CHARGE_STATUSES } from './domain/charge-status';
import { Charge } from './entities/charge.entity';
import { PaymentEvent } from './entities/payment-event.entity';
import type { PaymentEventPayload } from './entities/payment-event.entity';

const UNKNOWN_CHARGE = 'UNKNOWN_CHARGE';

/** Applies a stored webhook event to its charge. Every effect is safe to repeat. */
@Injectable()
export class PaymentEventProcessor {
  constructor(
    @InjectRepository(PaymentEvent) private readonly events: Repository<PaymentEvent>,
    @InjectRepository(Charge) private readonly charges: Repository<Charge>,
    private readonly chargesService: ChargesService,
    private readonly clock: Clock,
    private readonly logger: PinoLogger,
  ) {}

  async process(eventId: string): Promise<void> {
    const event = await this.events.findOneBy({ id: eventId });
    if (!event || event.processedAt) return;
    const { gateway } = event;
    const payload = event.payload as PaymentEventPayload;
    const gatewayChargeId = payload.externalChargeId;
    const charge = await this.charges.findOneBy({ gateway, gatewayChargeId });
    if (!charge) await this.postpone(event);
    else {
      await this.apply(event, charge);
      await this.events.update({ id: eventId }, { processedAt: this.clock.now(), error: null });
    }
  }

  /**
   * The provider may report a charge before its id was saved here. The event stays unprocessed
   * and the job fails, so that it retries; saving the id and a redelivery schedule it again.
   */
  private async postpone({ id: eventId, gateway }: PaymentEvent): Promise<never> {
    await this.events.update({ id: eventId }, { error: UNKNOWN_CHARGE });
    this.logger.warn({ eventId, gateway }, 'Payment event for an unknown charge');
    throw new Error(UNKNOWN_CHARGE);
  }

  private async apply({ gateway, ...event }: PaymentEvent, charge: Charge): Promise<void> {
    const payload = event.payload as PaymentEventPayload;
    const chargeId = charge.id;
    if (payload.type === 'paid') {
      const occurredAt = new Date(payload.occurredAt);
      await this.chargesService.markPaidFromGateway(chargeId, { occurredAt, gateway });
      return;
    }
    if (payload.type === 'canceled') {
      await this.fallBackToOffline(chargeId);
      return;
    }
    // Refunds are not applied in the MVP: the charge stays paid and the teacher's money is
    // sorted out by hand, so this must be followed up.
    this.logger.warn({ chargeId, gateway }, 'Refund at the gateway needs manual follow-up');
  }

  /** The gateway dropped the charge. It stays open here and is collected offline. */
  private async fallBackToOffline(chargeId: string): Promise<void> {
    await this.charges.update(
      { id: chargeId, status: In(OPEN_CHARGE_STATUSES) },
      {
        collectionMode: 'offline',
        gateway: null,
        gatewayChargeId: null,
        paymentUrl: null,
        pixCopyPaste: null,
      },
    );
  }
}
