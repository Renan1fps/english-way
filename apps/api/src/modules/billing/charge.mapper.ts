import type { ChargeDto, StudentChargeDto } from './dto/charge.dto';
import type { Charge } from './entities/charge.entity';

/** What other modules may know about a charge. */
export type ChargeSummary = Pick<
  Charge,
  | 'id'
  | 'teacherId'
  | 'studentId'
  | 'contractId'
  | 'amountCents'
  | 'dueOn'
  | 'description'
  | 'status'
  | 'collectionMode'
  | 'kind'
  | 'paidAt'
  | 'paymentUrl'
  | 'pixCopyPaste'
>;

export function toChargeSummary(charge: Charge): ChargeSummary {
  const { id, teacherId, studentId, contractId, amountCents, dueOn, description } = charge;
  const { status, collectionMode, kind, paidAt, paymentUrl, pixCopyPaste } = charge;
  return {
    ...{ id, teacherId, studentId, contractId, amountCents, dueOn, description },
    ...{ status, collectionMode, kind, paidAt, paymentUrl, pixCopyPaste },
  };
}

export function toChargeDto(charge: Charge, studentName: string): ChargeDto {
  const { id, studentId, contractId, amountCents, dueOn, periodStart, periodEnd } = charge;
  const { description, status, collectionMode, kind, paidAt, paidVia } = charge;
  const { paymentUrl, pixCopyPaste, gatewayError, createdAt } = charge;
  return {
    ...{ id, studentId, studentName, contractId, amountCents, dueOn, periodStart, periodEnd },
    ...{ description, status, collectionMode, kind, paidAt, paidVia },
    ...{ paymentUrl, pixCopyPaste, gatewayError, createdAt },
  };
}

/** Without internal fields. A settled charge no longer offers a way to pay it. */
export function toStudentChargeDto(charge: Charge): StudentChargeDto {
  const { id, amountCents, dueOn, periodStart, periodEnd, description } = charge;
  const { status, kind, paidAt } = charge;
  const isOpen = status === 'pending' || status === 'overdue';
  return {
    ...{ id, amountCents, dueOn, periodStart, periodEnd, description, status, kind, paidAt },
    paymentUrl: isOpen ? charge.paymentUrl : null,
    pixCopyPaste: isOpen ? charge.pixCopyPaste : null,
  };
}
