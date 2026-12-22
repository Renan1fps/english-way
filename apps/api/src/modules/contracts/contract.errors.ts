import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../common/errors';
import type { TermsProblem } from './domain/contract-terms';

const conflict = (code: string, detail: string) =>
  new ProblemException(HttpStatus.CONFLICT, code, detail);

const unprocessable = (code: string, detail: string) =>
  new ProblemException(HttpStatus.UNPROCESSABLE_ENTITY, code, detail);

export const contractErrors = {
  invalidTerms: (problems: TermsProblem[]) =>
    new ProblemException(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Request is invalid', {
      errors: problems.map(({ field, message }) => ({ field, messages: [message] })),
    }),
  monthlyExists: () =>
    conflict('MONTHLY_CONTRACT_EXISTS', 'The student already has an active monthly contract'),
  slotUnavailable: () =>
    conflict('SLOT_UNAVAILABLE', 'A slot overlaps another active contract of yours'),
  notActive: () => conflict('CONTRACT_NOT_ACTIVE', 'The contract is no longer active'),
  pauseNotFound: () =>
    new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found'),
  pauseOverlap: () => conflict('PAUSE_OVERLAP', 'The contract is already paused on these dates'),
  pauseStarted: () => conflict('PAUSE_ALREADY_STARTED', 'Only a future pause can be removed'),
  notPack: () => unprocessable('CONTRACT_NOT_PACK', 'Only pack contracts sell credits'),
  noCredits: () => unprocessable('NO_CREDITS', 'The student has no credits left'),
};
