import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../common/errors';

export const shareErrors = {
  notScheduled: () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'LESSON_NOT_SCHEDULED',
      'Only a scheduled lesson can be announced',
    ),
  notMakeup: () =>
    new ProblemException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'LESSON_NOT_MAKEUP',
      'This lesson is not a make-up',
    ),
};
