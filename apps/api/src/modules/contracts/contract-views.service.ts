import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { TenantRepository } from '../../common/tenant';
import { StudentsService } from '../students';
import { toContractDto } from './contract.mapper';
import type { ContractDto } from './dto/contract.dto';
import { ContractPause } from './entities/contract-pause.entity';
import { Contract } from './entities/contract.entity';

/** Contracts with their pauses, as the teacher's screens show them. */
@Injectable()
export class ContractViewsService {
  private readonly contracts: TenantRepository<Contract>;
  private readonly pauses: TenantRepository<ContractPause>;

  constructor(
    @InjectRepository(Contract) contracts: Repository<Contract>,
    @InjectRepository(ContractPause) pauses: Repository<ContractPause>,
    private readonly students: StudentsService,
  ) {
    this.contracts = new TenantRepository(contracts);
    this.pauses = new TenantRepository(pauses);
  }

  async get(teacherId: string, id: string): Promise<ContractDto> {
    const contract = await this.contracts.findOneOrFail(teacherId, id);
    const [view] = await this.withPauses(teacherId, [contract]);
    return view!;
  }

  async listForStudent(teacherId: string, studentId: string): Promise<ContractDto[]> {
    await this.students.getForTeacher(teacherId, studentId);
    const contracts = await this.contracts.find(teacherId, {
      where: { studentId },
      order: { createdAt: 'DESC' },
    });
    return this.withPauses(teacherId, contracts);
  }

  private async withPauses(teacherId: string, contracts: Contract[]): Promise<ContractDto[]> {
    const pauses = await this.pauses.find(teacherId, {
      where: { contractId: In(contracts.map((contract) => contract.id)) },
      order: { fromDate: 'ASC' },
    });
    return contracts.map((contract) => {
      const own = pauses.filter((pause) => pause.contractId === contract.id);
      return toContractDto(contract, own);
    });
  }
}
