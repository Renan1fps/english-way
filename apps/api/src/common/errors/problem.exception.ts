import { HttpException } from '@nestjs/common';

/** An error with a stable UPPER_SNAKE code, rendered as RFC 7807 problem+json. */
export class ProblemException extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    readonly detail?: string,
    readonly extra?: Record<string, unknown>,
  ) {
    super(detail ?? code, status);
  }
}
