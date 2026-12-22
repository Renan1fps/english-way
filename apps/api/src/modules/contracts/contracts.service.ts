import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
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

  async getContract(teacherId: string, contractId: string): Promise<ContractSummary> {
    return toContractSummary(await this.contracts().findOneOrFail(teacherId, contractId));
  }

  async getPauses(teacherId: string, contractId: string): Promise<ContractPauseDto[]> {
    await this.contracts().findOneOrFail(teacherId, contractId);
    const pauses = new TenantRepository(this.dataSource.getRepository(ContractPause));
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

  private contracts(): TenantRepository<Contract> {
    return new TenantRepository(this.dataSource.getRepository(Contract));
  }
}
