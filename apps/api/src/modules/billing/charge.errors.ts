import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../common/errors';

const conflict = (code: string, detail: string) =>
  new ProblemException(HttpStatus.CONFLICT, code, detail);

export const chargeErrors = {
  /** Why a charge in a final status cannot change. */
  paid: () => conflict('CHARGE_ALREADY_PAID', 'The charge is already paid'),
  canceled: () => conflict('CHARGE_CANCELED', 'The charge was canceled'),
  overdue: () => conflict('CHARGE_OVERDUE', 'The charge is already overdue'),
  packAlreadyCharged: () =>
    conflict('PACK_ALREADY_CHARGED', 'This contract already has a pack charged on this date'),
};
