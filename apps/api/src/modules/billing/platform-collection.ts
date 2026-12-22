import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { AppConfig } from '../../common/config';
import { runInTransaction } from '../../common/db';
import { JobsService } from '../../common/jobs';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { isOpenCharge } from './domain/charge-status';
import { Charge } from './entities/charge.entity';
import type { GatewayError } from './entities/charge.entity';
import { TeacherPaymentAccount } from './entities/teacher-payment-account.entity';
import { GatewayCollection } from './gateway-collection';
import { PaymentGatewayRegistry } from './gateways/payment-gateway.registry';
import { withRetries } from './gateways/with-retries';
import { CANCEL_AT_GATEWAY_JOB } from './jobs/cancel-at-gateway.job';
import { PROCESS_EVENT_JOB } from './jobs/process-event.job';
import { PaymentEventInbox } from './payment-event-inbox';
import type { GatewayCharge, GatewayChargeInput } from './payment-gateway.port';

const PLATFORM_FEE_CENTS = 0;

type Request = { input: GatewayChargeInput } | { error: GatewayError };

/** Issues and cancels charges at the payment gateway. */
@Injectable()
export class PlatformCollection extends GatewayCollection {
  constructor(
    @InjectRepository(Charge) private readonly charges: Repository<Charge>,
    @InjectRepository(TeacherPaymentAccount)
    private readonly accounts: Repository<TeacherPaymentAccount>,
    private readonly dataSource: DataSource,
    private readonly registry: PaymentGatewayRegistry,
    private readonly teachers: TeachersService,
    private readonly students: StudentsService,
    private readonly jobs: JobsService,
    private readonly inbox: PaymentEventInbox,
    private readonly config: AppConfig,
  ) {
    super();
  }

  /** Idempotent by `chargeId`: a charge that already has its link, or was settled, is left alone. */
  async createCharge(chargeId: string): Promise<void> {
    const charge = await this.charges.findOneBy({ id: chargeId });
    if (!charge || !awaitsLink(charge)) return;
    if (!(await this.isEnabledFor(charge.teacherId))) {
      await this.charges.update({ id: chargeId }, { collectionMode: 'offline' });
      return;
    }
    const request = await this.requestFor(charge);
    if ('error' in request) {
      await this.recordFailure(chargeId, request.error);
      return;
    }
    await this.attach(chargeId, await this.createAtGateway(chargeId, request.input));
  }

  async cancelCharge(charge: Charge, tx: EntityManager): Promise<void> {
    const { gateway, gatewayChargeId } = charge;
    const data = { gateway: gateway!, externalChargeId: gatewayChargeId! };
    await this.jobs.enqueue(CANCEL_AT_GATEWAY_JOB, data, { tx });
  }

  private async isEnabledFor(teacherId: string): Promise<boolean> {
    return (
      this.config.platformPaymentsEnabled && (await this.teachers.hasPlatformPayments(teacherId))
    );
  }

  /** What to send to the gateway, or why the charge cannot be sent. */
  private async requestFor(charge: Charge): Promise<Request> {
    const { teacherId, studentId, amountCents, dueOn } = charge;
    const gateway = this.registry.current.name;
    const account = await this.accounts.findOneBy({ teacherId, gateway, status: 'active' });
    if (!account) return { error: 'PAYMENT_ACCOUNT_MISSING' };
    const { name, email, taxId } = await this.students.getPayer(teacherId, studentId);
    if (!email) return { error: 'PAYER_EMAIL_MISSING' };
    if (!taxId) return { error: 'PAYER_TAX_ID_MISSING' };
    const { externalAccountId } = account;
    const input: GatewayChargeInput = {
      ...{ externalAccountId, chargeId: charge.id, amountCents, dueOn },
      methods: ['pix', 'card'],
      payer: { name, email, taxId },
      platformFeeCents: PLATFORM_FEE_CENTS,
    };
    return { input };
  }

  private async createAtGateway(chargeId: string, input: GatewayChargeInput) {
    const gateway = this.registry.current;
    try {
      const created = await withRetries(() => gateway.createCharge(input));
      return { ...created, gateway: gateway.name };
    } catch (error) {
      await this.recordFailure(chargeId, 'GATEWAY_UNAVAILABLE');
      // The job retries later.
      throw error;
    }
  }

  private async recordFailure(chargeId: string, gatewayError: GatewayError): Promise<void> {
    await this.charges.update({ id: chargeId, gatewayChargeId: IsNull() }, { gatewayError });
  }

  private attach(chargeId: string, created: GatewayCharge & { gateway: string }): Promise<void> {
    return runInTransaction(this.dataSource, async (tx) => {
      const lock = { mode: 'pessimistic_write' } as const;
      const charge = await tx.findOneOrFail(Charge, { where: { id: chargeId }, lock });
      if (charge.gatewayChargeId) return;
      const { gateway, externalChargeId, paymentUrl, pixCopyPaste = null } = created;
      // Settled while the gateway was being called: what was just created there must not be paid.
      if (!awaitsLink(charge)) {
        await this.jobs.enqueue(CANCEL_AT_GATEWAY_JOB, { gateway, externalChargeId }, { tx });
        return;
      }
      const link = { gateway, gatewayChargeId: externalChargeId, paymentUrl, pixCopyPaste };
      await tx.save(Object.assign(charge, link, { gatewayError: null }));
      await this.scheduleEarlyEvents({ gateway, externalChargeId }, tx);
    });
  }

  /** Webhooks that arrived before the gateway id was saved. */
  private async scheduleEarlyEvents(
    ref: { gateway: string; externalChargeId: string },
    tx: EntityManager,
  ): Promise<void> {
    for (const eventId of await this.inbox.listUnprocessed(ref, tx)) {
      await this.jobs.enqueue(PROCESS_EVENT_JOB, { eventId }, { tx, singletonKey: eventId });
    }
  }
}

function awaitsLink({ collectionMode, gatewayChargeId, status }: Charge): boolean {
  return collectionMode === 'platform' && !gatewayChargeId && isOpenCharge(status);
}
