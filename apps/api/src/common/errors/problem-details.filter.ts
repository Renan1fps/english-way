import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Response } from 'express';
import { internalProblem, PROBLEM_CONTENT_TYPE, toExpectedProblem } from './problem-details';

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const problem = toExpectedProblem(exception) ?? this.handleUnknown(exception);
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(problem.status)
      .type(PROBLEM_CONTENT_TYPE)
      .json(problem);
  }

  private handleUnknown(exception: unknown) {
    Sentry.captureException(exception);
    this.logger.error({ err: exception }, 'Unhandled error');
    return internalProblem();
  }
}
