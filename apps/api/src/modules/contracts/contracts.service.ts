import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull, MoreThanOrEqual, Not } from 'typeorm';
import { Clock } from '../../common/clock';
import { TenantRepository } from '../../common/tenant';
import { toContractSummary, toPauseDto } from './contract.mapper';
import type { ContractSummary } from './contract.mapper';
import { CreditsService } from './credits.service';
import type { ConsumeCreditInput, CreditBalance, PackPurchaseInput } from './credits.service';
import type { ContractPauseDto } from './dto/contract.dto';
import type { CreditEntryDto } from './dto/credits.dto';
import { ContractPause } from './entities/contract-pause.entity';
import { Contract } from './entities/contract.entity';

export type ContractFilter = { studentId?: string };
export type ContractRef = { id: string; teacherId: string };

/** The contracts module as other modules see it. Another teacher's data behaves as missing. */
@Injectable()
export class ContractsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly credits: CreditsService,
    private readonly clock: Clock,
  ) {}

  async getActiveContracts(
    teacherId: string,
    { studentId }: ContractFilter = {},
  ): Promise<ContractSummary[]> {
    const contracts = await this.contracts().find(teacherId, {
      where: { status: 'active', ...(studentId && { studentId }) },
      order: { createdAt: 'ASC' },
    });
    return contracts.map(toContractSummary);
  }

  async getContract(
    teacherId: string,
    contractId: string,
    tx?: EntityManager,
  ): Promise<ContractSummary> {
    return toContractSummary(await this.contracts(tx).findOneOrFail(teacherId, contractId));
  }

  /** Whether lessons of the contract use pack credits. False for a lesson with no contract. */
  async isPack(teacherId: string, contractId: string | null, tx?: EntityManager): Promise<boolean> {
    if (contractId === null) return false;
    return (await this.contracts(tx).findOneOrFail(teacherId, contractId)).type === 'pack';
  }

  /**
   * Across all teachers, for background work only: contracts with slots that are active or have
   * not ended before `date`.
   */
  async listScheduled(date: string): Promise<ContractRef[]> {
    const slots = Not(IsNull());
    const found = await this.dataSource.getRepository(Contract).find({
      select: { id: true, teacherId: true },
      where: [
        { slots, status: 'active' },
        { slots, endsOn: MoreThanOrEqual(date) },
      ],
    });
    return found.map(({ id, teacherId }) => ({ id, teacherId }));
  }

  /**
   * Across all teachers, for background work only: monthly and per-lesson contracts that are
   * active, or that ended on or after `endedSince` and may still owe a charge. A canceled
   * per-lesson contract still owes the lessons already given; a canceled monthly one does not.
   */
  async listBillable(endedSince: string): Promise<ContractSummary[]> {
    const type = In(['monthly', 'per_lesson']);
    const found = await this.dataSource.getRepository(Contract).find({
      where: [
        { type, status: 'active' },
        { type, status: 'ended', endsOn: MoreThanOrEqual(endedSince) },
        { type: 'per_lesson', status: 'canceled', endsOn: MoreThanOrEqual(endedSince) },
      ],
      order: { createdAt: 'ASC' },
    });
    return found.map(toContractSummary);
  }

  /** Across all teachers, for background work that only holds a contract id. */
  async findRef(contractId: string): Promise<ContractRef | null> {
    const found = await this.dataSource.getRepository(Contract).findOneBy({ id: contractId });
    return found && { id: found.id, teacherId: found.teacherId };
  }

  async getPauses(
    teacherId: string,
    contractId: string,
    tx: EntityManager = this.dataSource.manager,
  ): Promise<ContractPauseDto[]> {
    await this.contracts(tx).findOneOrFail(teacherId, contractId);
    const pauses = new TenantRepository(tx.getRepository(ContractPause));
    const found = await pauses.find(teacherId, {
      where: { contractId },
      order: { fromDate: 'ASC' },
    });
    return found.map(toPauseDto);
  }

  consumeCredit(
    teacherId: string,
    input: ConsumeCreditInput,
    tx?: EntityManager,
  ): Promise<CreditEntryDto> {
    return this.credits.consume(teacherId, input, tx);
  }

  refundCredit(teacherId: string, input: { lessonId: string }, tx?: EntityManager): Promise<void> {
    return this.credits.refund(teacherId, input.lessonId, tx);
  }

  recordPackPurchase(
    teacherId: string,
    input: PackPurchaseInput,
    tx?: EntityManager,
  ): Promise<CreditEntryDto> {
    return this.credits.recordPackPurchase(teacherId, input, tx);
  }

  getBalance(teacherId: string, studentId: string): Promise<CreditBalance> {
    return this.credits.getBalance(teacherId, studentId);
  }

  /** Writes off what expired by `now`, for one teacher or for all of them. */
  expireCredits(teacherId: string | undefined, now: Date = this.clock.now()): Promise<number> {
    return this.credits.expire(teacherId, now);
  }

  private contracts(tx: EntityManager = this.dataSource.manager): TenantRepository<Contract> {
    return new TenantRepository(tx.getRepository(Contract));
  }
}
