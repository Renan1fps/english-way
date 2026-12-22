import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { PinoLogger } from 'nestjs-pino';
import { TenantRepository } from '../../common/tenant';
import { toChargeSummary } from './charge.mapper';
import type { ChargeSummary } from './charge.mapper';
import { ChargeSettlement } from './charge-settlement';
import { Charge } from './entities/charge.entity';

export type GatewayPayment = { occurredAt: Date; gateway: string };

export type ReminderFilter = { status: 'pending' | 'overdue'; dueOn: string };

/** The billing module as other modules see it. */
@Injectable()
export class ChargesService {
  private readonly charges: TenantRepository<Charge>;

  constructor(
    @InjectRepository(Charge) private readonly repository: Repository<Charge>,
    private readonly settlement: ChargeSettlement,
    private readonly logger: PinoLogger,
  ) {
    this.charges = new TenantRepository(repository);
  }

  /** Another teacher's charge behaves as missing. */
  async getById(teacherId: string, chargeId: string): Promise<ChargeSummary> {
    return toChargeSummary(await this.charges.findOneOrFail(teacherId, chargeId));
  }

  /**
   * For background work that only holds a charge id. Repeating it changes nothing. A payment
   * for a canceled charge leaves it canceled. That one, and a second payment of a charge
   * already paid offline, are logged for a manual follow-up.
   */
  async markPaidFromGateway(chargeId: string, payment: GatewayPayment): Promise<void> {
    const found = await this.repository.findOneByOrFail({ id: chargeId });
    const { occurredAt, gateway } = payment;
    const outcome = await this.settlement.apply(found, {
      event: 'pay',
      changes: { paidAt: occurredAt, paidVia: 'platform', gateway },
    });
    if (!outcome.ok) await this.reportUnapplied(chargeId, gateway, outcome.reason);
  }

  private async reportUnapplied(chargeId: string, gateway: string, reason: string) {
    if (reason === 'canceled') {
      this.logger.warn({ chargeId, gateway }, 'Payment received for a canceled charge');
      return;
    }
    if (await this.repository.existsBy({ id: chargeId, paidVia: 'offline' })) {
      this.logger.warn({ chargeId, gateway }, 'Payment received for a charge paid offline');
    }
  }

  /** Across all teachers, for reminders: the open charges due on a date. */
  async listForReminders({ status, dueOn }: ReminderFilter): Promise<ChargeSummary[]> {
    const found = await this.repository.find({
      where: { status, dueOn },
      order: { createdAt: 'ASC' },
    });
    return found.map(toChargeSummary);
  }

  /** What the student still owes this teacher, in cents. */
  async amountDueCents(teacherId: string, studentId: string): Promise<number> {
    const open = await this.charges.find(teacherId, {
      where: { studentId, status: In(['pending', 'overdue']) },
    });
    return open.reduce((total, charge) => total + charge.amountCents, 0);
  }
}
