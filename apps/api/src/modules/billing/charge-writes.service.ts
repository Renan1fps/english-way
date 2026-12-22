import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { ContractsService } from '../contracts';
import type { CreditEntryDto } from '../contracts';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { chargeErrors } from './charge.errors';
import { ChargeIssuer } from './charge-issuer';
import { ChargeSettlement } from './charge-settlement';
import type { Settlement } from './charge-settlement';
import { draftPackCharge } from './domain/charge-calculator';
import type { CreateChargeDto } from './dto/charge.dto';
import { Charge } from './entities/charge.entity';

export type PackSale = { charge: Charge | null; credits: CreditEntryDto };

export type PackRequest = { contractId: string; purchasedOn: string };

/** What the teacher does to charges. */
@Injectable()
export class ChargeWritesService {
  private readonly charges: TenantRepository<Charge>;

  constructor(
    @InjectRepository(Charge) repository: Repository<Charge>,
    private readonly dataSource: DataSource,
    private readonly contracts: ContractsService,
    private readonly students: StudentsService,
    private readonly issuer: ChargeIssuer,
    private readonly settlement: ChargeSettlement,
    private readonly clock: Clock,
    private readonly teachers: TeachersService,
  ) {
    this.charges = new TenantRepository(repository);
  }

  async createOneOff(teacherId: string, input: CreateChargeDto): Promise<Charge> {
    await this.students.getForTeacher(teacherId, input.studentId);
    const { collectionMode = 'offline', ...fields } = input;
    const charge = { ...fields, teacherId, collectionMode, kind: 'one_off' as const };
    // Without a contract there is nothing to conflict with, so a charge is always created.
    return runInTransaction(this.dataSource, async (tx) => (await this.issuer.issue(tx, charge))!);
  }

  /**
   * The credits and their charge exist together or not at all. A free pack has no charge, and
   * neither has one sold on a plan without charges: the lesson credits are part of the agenda.
   */
  async sellPack(teacherId: string, { contractId, purchasedOn }: PackRequest): Promise<PackSale> {
    const contract = await this.contracts.getContract(teacherId, contractId);
    const { studentId, priceCents, lessonsPerPack, collectionMode } = contract;
    const { name: studentName } = await this.students.getForTeacher(teacherId, studentId);
    const chargesIt = await this.teachers.hasFeature(teacherId, 'charges');
    return runInTransaction(this.dataSource, async (tx) => {
      const purchase = { contractId, purchasedOn };
      const credits = await this.contracts.recordPackPurchase(teacherId, purchase, tx);
      if (priceCents === 0 || !chargesIt) return { charge: null, credits };
      const terms = { id: contractId, priceCents, lessonsPerPack: lessonsPerPack!, studentName };
      const draft = draftPackCharge(terms, purchasedOn);
      const owner = { teacherId, studentId, collectionMode, kind: 'pack' as const };
      const charge = await this.issuer.issue(tx, { ...draft, ...owner });
      if (!charge) throw chargeErrors.packAlreadyCharged();
      return { charge, credits };
    });
  }

  markPaid(teacherId: string, chargeId: string, paidAt?: string): Promise<Charge> {
    const changes = {
      paidAt: paidAt ? new Date(paidAt) : this.clock.now(),
      paidVia: 'offline' as const,
    };
    return this.settle(teacherId, chargeId, { event: 'pay', changes });
  }

  cancel(teacherId: string, chargeId: string): Promise<Charge> {
    return this.settle(teacherId, chargeId, { event: 'cancel' });
  }

  private async settle(
    teacherId: string,
    chargeId: string,
    settlement: Settlement,
  ): Promise<Charge> {
    const found = await this.charges.findOneOrFail(teacherId, chargeId);
    const outcome = await this.settlement.apply(found, settlement);
    if (!outcome.ok) throw chargeErrors[outcome.reason]();
    return outcome.charge;
  }
}
