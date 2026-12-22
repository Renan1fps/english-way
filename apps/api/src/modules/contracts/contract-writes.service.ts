import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { scheduleLockKey } from './advisory-lock';
import { contractErrors } from './contract.errors';
import { findEndDateProblems, findTermsProblems } from './domain/contract-terms';
import type { ContractStatus, ContractTerms } from './domain/contract-terms';
import { localDateOf, periodsIntersect } from './domain/dates';
import { slotsOverlap } from './domain/slots';
import type { CreateContractDto } from './dto/create-contract.dto';
import type { UpdateContractDto } from './dto/update-contract.dto';
import { Contract } from './entities/contract.entity';
import { LessonSyncRequests } from './lesson-sync-requests';

type NewContract = { teacherId: string; studentId: string };

function assertTerms(terms: ContractTerms, isEndChosen: boolean): void {
  const problems = [
    ...findTermsProblems(terms),
    ...(isEndChosen ? findEndDateProblems(terms) : []),
  ];
  if (problems.length > 0) throw contractErrors.invalidTerms(problems);
}

/** A validated DTO has an own `undefined` property for every field that was not sent. */
function sentFields<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

function clashes(contract: Contract, other: Contract): boolean {
  const period = ({ startsOn, endsOn }: Contract) => ({ from: startsOn, until: endsOn });
  if (other.id === contract.id || !periodsIntersect(period(contract), period(other))) return false;
  return (contract.slots ?? []).some((slot) =>
    (other.slots ?? []).some((taken) => slotsOverlap(slot, taken)),
  );
}

/** Creates and changes contracts, keeping the teacher's weekly schedule free of overlaps. */
@Injectable()
export class ContractWritesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly students: StudentsService,
    private readonly teachers: TeachersService,
    private readonly clock: Clock,
    private readonly lessons: LessonSyncRequests,
  ) {}

  async create(ref: NewContract, input: CreateContractDto): Promise<Contract> {
    const { teacherId, studentId } = ref;
    await this.students.getForTeacher(teacherId, studentId);
    const contract = this.dataSource.getRepository(Contract).create({
      lessonsPerPack: null,
      billingDay: null,
      endsOn: null,
      defaultMeetingUrl: null,
      collectionMode: 'offline',
      status: 'active',
      ...sentFields(input),
      slots: input.slots?.length ? input.slots : null,
      studentId,
    });
    assertTerms(contract, true);
    return this.locked(teacherId, async (manager) => {
      if (contract.type === 'monthly') await this.assertNoMonthly(manager, ref);
      await this.assertSlotsFree(manager, teacherId, contract);
      const saved = await this.contracts(manager).save(teacherId, contract);
      if (saved.slots) await this.lessons.requestSync(manager, { contractId: saved.id });
      return saved;
    });
  }

  update(teacherId: string, id: string, changes: UpdateContractDto): Promise<Contract> {
    return this.locked(teacherId, async (manager) => {
      const contract = await this.contracts(manager).findOneOrFail(teacherId, id);
      if (contract.status !== 'active') throw contractErrors.notActive();
      const sent = sentFields(changes);
      const hadSlots = contract.slots !== null;
      const endsOn = await this.resolveEnd(contract, sent, manager);
      Object.assign(contract, sent, { endsOn });
      if (sent.slots !== undefined) contract.slots = sent.slots?.length ? sent.slots : null;
      assertTerms(contract, sent.endsOn !== undefined);
      // A status change also moves the end date.
      const moves = [sent.slots, sent.endsOn, sent.status];
      const isRescheduled = moves.some((value) => value !== undefined);
      if (isRescheduled && contract.status === 'active') {
        await this.assertSlotsFree(manager, teacherId, contract);
      }
      const saved = await this.contracts(manager).save(teacherId, contract);
      const isForLessons = isRescheduled || sent.defaultMeetingUrl !== undefined;
      if (isForLessons && (hadSlots || saved.slots)) {
        await this.lessons.requestSync(manager, { contractId: saved.id });
      }
      return saved;
    });
  }

  /** Ending a contract closes it today, unless a date was sent or it had already ended. */
  private async resolveEnd(
    contract: Contract,
    { endsOn, status }: { endsOn?: string | null; status?: ContractStatus },
    manager: EntityManager,
  ): Promise<string | null> {
    const chosen = endsOn === undefined ? contract.endsOn : endsOn;
    if (status === undefined || status === 'active' || endsOn) return chosen;
    const timezone = await this.teachers.getTimezone(contract.teacherId, manager);
    const today = localDateOf(this.clock.now(), timezone);
    return chosen !== null && chosen < today ? chosen : today;
  }

  private async assertNoMonthly(
    manager: EntityManager,
    { teacherId, studentId }: NewContract,
  ): Promise<void> {
    const monthly = await this.contracts(manager).find(teacherId, {
      where: { studentId, type: 'monthly', status: 'active' },
    });
    if (monthly.length > 0) throw contractErrors.monthlyExists();
  }

  private async assertSlotsFree(
    manager: EntityManager,
    teacherId: string,
    contract: Contract,
  ): Promise<void> {
    if (!contract.slots) return;
    const active = await this.contracts(manager).find(teacherId, { where: { status: 'active' } });
    if (active.some((other) => clashes(contract, other))) throw contractErrors.slotUnavailable();
  }

  private locked<T>(teacherId: string, work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return runInTransaction(this.dataSource, async (manager) => {
      await lockForTransaction(manager, scheduleLockKey(teacherId));
      return work(manager);
    });
  }

  private contracts(manager: EntityManager): TenantRepository<Contract> {
    return new TenantRepository(manager.getRepository(Contract));
  }
}
