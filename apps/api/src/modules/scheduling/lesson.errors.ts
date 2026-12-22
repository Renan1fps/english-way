import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../common/errors';
import type { MakeupRefusal } from './domain/makeup-booking';

const REFUSALS: Record<Exclude<MakeupRefusal, 'SLOT_UNAVAILABLE'>, string> = {
  POLICY_MAKEUP_NONE: 'There is no make-up to use',
  POLICY_MAKEUP_EXPIRED: 'The make-up expires before this time',
  SLOT_OUTSIDE_AVAILABILITY: "This time is outside the teacher's availability",
  SLOT_IN_PAST: 'This time has passed',
  SLOT_TOO_SOON: 'This time does not give enough notice',
};

const notFound = () =>
  new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');

const slotUnavailable = () =>
  new ProblemException(
    HttpStatus.CONFLICT,
    'SLOT_UNAVAILABLE',
    'Another lesson already takes this time',
  );

const invalid = (field: string, message: string) =>
  new ProblemException(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Request is invalid', {
    errors: [{ field, messages: [message] }],
  });

export const lessonErrors = {
  invalid,
  slotUnavailable,
  makeupRefused: (code: MakeupRefusal) =>
    code === 'SLOT_UNAVAILABLE'
      ? slotUnavailable()
      : new ProblemException(HttpStatus.UNPROCESSABLE_ENTITY, code, REFUSALS[code]),
  makeupUsed: () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'MAKEUP_ALREADY_USED',
      'A used make-up cannot be removed',
    ),
  notCancelable: () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'LESSON_NOT_CANCELABLE',
      'Only a scheduled lesson can be canceled',
    ),
  notScheduled: () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'LESSON_NOT_SCHEDULED',
      'Only a scheduled lesson can be changed',
    ),
  contractNotFound: notFound,
  lessonNotFound: notFound,
};
