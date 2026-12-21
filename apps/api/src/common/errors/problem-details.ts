import { HttpException, HttpStatus } from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import { ProblemException } from './problem.exception';

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

export type ProblemDetails = {
  type: 'about:blank';
  title: string;
  status: number;
  code: string;
  detail?: string;
  [extra: string]: unknown;
};

type ProblemInput = {
  status: number;
  code?: string;
  detail?: string;
  extra?: Record<string, unknown>;
};

/** Errors raised by Express middleware, such as a malformed or oversized body. */
type ClientHttpError = Error & { status: number; expose: true };

function buildProblem({ status, code, detail, extra }: ProblemInput): ProblemDetails {
  return {
    ...extra,
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
    status,
    code: code ?? HttpStatus[status] ?? 'ERROR',
    detail,
  };
}

function isClientHttpError(error: unknown): error is ClientHttpError {
  if (!(error instanceof Error)) return false;
  const { status, expose } = error as Partial<ClientHttpError>;
  return expose === true && typeof status === 'number' && status >= 400 && status < 500;
}

/** Returns undefined for errors that were not meant to reach the client. */
export function toExpectedProblem(error: unknown): ProblemDetails | undefined {
  if (error instanceof ProblemException) {
    const { code, detail, extra } = error;
    return buildProblem({ status: error.getStatus(), code, detail, extra });
  }
  if (error instanceof HttpException) {
    return buildProblem({ status: error.getStatus(), detail: error.message });
  }
  if (isClientHttpError(error)) {
    return buildProblem({ status: error.status, detail: error.message });
  }
  return undefined;
}

export function internalProblem(): ProblemDetails {
  return buildProblem({ status: HttpStatus.INTERNAL_SERVER_ERROR, code: 'INTERNAL' });
}
