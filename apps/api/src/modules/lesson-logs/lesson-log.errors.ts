import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../common/errors';

export const lessonLogErrors = {
  notLoggable: () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'LESSON_NOT_LOGGABLE',
      'A canceled lesson, or one more than 2 hours away, cannot be logged',
    ),
  noLog: () =>
    new ProblemException(
      HttpStatus.NOT_FOUND,
      'LESSON_LOG_NOT_FOUND',
      'This lesson has no log yet',
    ),
  lessonNotFound: () =>
    new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found'),
  invalidCursor: () =>
    new ProblemException(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Request is invalid', {
      errors: [{ field: 'cursor', messages: ['cursor is not valid'] }],
    }),
};
