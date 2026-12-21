import { HttpStatus, ValidationError, ValidationPipe } from '@nestjs/common';
import { ProblemException } from './problem.exception';

type FieldError = { field: string; messages: string[] };

function toFieldErrors(errors: ValidationError[], parentPath = ''): FieldError[] {
  return errors.flatMap((error) => {
    const field = `${parentPath}${error.property}`;
    const messages = Object.values(error.constraints ?? {});
    const own = messages.length > 0 ? [{ field, messages }] : [];
    return [...own, ...toFieldErrors(error.children ?? [], `${field}.`)];
  });
}

function toValidationProblem(errors: ValidationError[]): ProblemException {
  return new ProblemException(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Request is invalid', {
    errors: toFieldErrors(errors),
  });
}

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: toValidationProblem,
  });
}
