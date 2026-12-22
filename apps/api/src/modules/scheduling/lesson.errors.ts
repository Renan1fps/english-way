import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../common/errors';

const invalid = (field: string, message: string) =>
  new ProblemException(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Request is invalid', {
    errors: [{ field, messages: [message] }],
  });

export const lessonErrors = {
  invalid,
  slotUnavailable: () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'SLOT_UNAVAILABLE',
      'Another lesson already takes this time',
    ),
  notScheduled: () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'LESSON_NOT_SCHEDULED',
      'Only a scheduled lesson can be changed',
    ),
  contractNotFound: () =>
    new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found'),
};
