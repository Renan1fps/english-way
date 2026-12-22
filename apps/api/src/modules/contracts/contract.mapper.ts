import type { ContractDto, ContractPauseDto } from './dto/contract.dto';
import type { CreditEntryDto } from './dto/credits.dto';
import type { ContractPause } from './entities/contract-pause.entity';
import type { Contract } from './entities/contract.entity';
import type { CreditEntry } from './entities/credit-entry.entity';

/** What other modules may know about a contract. */
export type ContractSummary = Pick<
  Contract,
  | 'id'
  | 'teacherId'
  | 'studentId'
  | 'type'
  | 'priceCents'
  | 'lessonsPerPack'
  | 'slots'
  | 'billingDay'
  | 'collectionMode'
  | 'startsOn'
  | 'endsOn'
  | 'status'
  | 'defaultMeetingUrl'
  | 'createdAt'
  | 'updatedAt'
>;

export function toContractSummary(contract: Contract): ContractSummary {
  const { id, teacherId, studentId, type, priceCents, lessonsPerPack, slots } = contract;
  const { billingDay, collectionMode, startsOn, endsOn, status, createdAt, updatedAt } = contract;
  return {
    ...{ id, teacherId, studentId, type, priceCents, lessonsPerPack, slots },
    ...{ billingDay, collectionMode, startsOn, endsOn, status, createdAt, updatedAt },
    defaultMeetingUrl: contract.defaultMeetingUrl,
  };
}

export function toPauseDto({ id, fromDate, untilDate }: ContractPause): ContractPauseDto {
  return { id, fromDate, untilDate };
}

export function toContractDto(contract: Contract, pauses: ContractPause[]): ContractDto {
  const { id, studentId, type, priceCents, lessonsPerPack, slots, billingDay } = contract;
  const { collectionMode, startsOn, endsOn, status, createdAt, updatedAt } = contract;
  return {
    ...{ id, studentId, type, priceCents, lessonsPerPack, slots, billingDay },
    ...{ collectionMode, startsOn, endsOn, status, createdAt, updatedAt },
    defaultMeetingUrl: contract.defaultMeetingUrl,
    pauses: pauses.map(toPauseDto),
  };
}

export function toCreditEntryDto(entry: CreditEntry): CreditEntryDto {
  const { id, contractId, delta, reason, lessonId, expiresAt, sourceEntryId, createdAt } = entry;
  return { id, contractId, delta, reason, lessonId, expiresAt, sourceEntryId, createdAt };
}
