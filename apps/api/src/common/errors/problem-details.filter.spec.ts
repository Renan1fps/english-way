import { ArgumentsHost, BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Response } from 'express';
import { mock } from 'jest-mock-extended';
import { ProblemDetailsFilter } from './problem-details.filter';
import { ProblemException } from './problem.exception';

jest.mock('@sentry/nestjs', () => ({ captureException: jest.fn() }));

function catchWith(exception: unknown) {
  const response = mock<Response>();
  response.status.mockReturnValue(response);
  response.type.mockReturnValue(response);
  const host = mock<ArgumentsHost>();
  host.switchToHttp.mockReturnValue({
    getResponse: <T>() => response as T,
    getRequest: <T>() => ({}) as T,
    getNext: <T>() => ({}) as T,
  });
  new ProblemDetailsFilter().catch(exception, host);
  return response;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Logger.prototype, 'error').mockImplementation();
});

test('Deve responder uma ProblemException como problem+json', () => {
  const exception = new ProblemException(422, 'SLOT_UNAVAILABLE', 'Slot taken', { slot: '10:00' });
  const response = catchWith(exception);
  expect(response.status).toHaveBeenCalledWith(422);
  expect(response.type).toHaveBeenCalledWith('application/problem+json');
  expect(response.json).toHaveBeenCalledWith({
    type: 'about:blank',
    title: 'Unprocessable Entity',
    status: 422,
    code: 'SLOT_UNAVAILABLE',
    detail: 'Slot taken',
    slot: '10:00',
  });
  expect(Sentry.captureException).not.toHaveBeenCalled();
});

test('Não deve deixar os campos extras sobrescreverem o status e o código', () => {
  const exception = new ProblemException(409, 'CONFLICT', undefined, { status: 200, code: 'OK' });
  const response = catchWith(exception);
  expect(response.json).toHaveBeenCalledWith(
    expect.objectContaining({ status: 409, code: 'CONFLICT' }),
  );
});

test.each([
  [new NotFoundException(), 404, 'NOT_FOUND'],
  [new BadRequestException('Invalid id'), 400, 'BAD_REQUEST'],
  [Object.assign(new Error('Too large'), { status: 413, expose: true }), 413, 'PAYLOAD_TOO_LARGE'],
])('Deve manter o status de um erro esperado (%s)', (exception, status, code) => {
  const response = catchWith(exception);
  expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ status, code }));
  expect(Sentry.captureException).not.toHaveBeenCalled();
});

test.each([
  ['um erro qualquer', new Error('connection password=secret refused')],
  ['um erro externo com status', Object.assign(new Error('upstream'), { status: 404 })],
  ['um valor que não é erro', 'boom'],
])('Não deve expor %s e deve reportá-lo ao Sentry', (_case, exception) => {
  const response = catchWith(exception);
  expect(response.json).toHaveBeenCalledWith({
    type: 'about:blank',
    title: 'Internal Server Error',
    status: 500,
    code: 'INTERNAL',
    detail: undefined,
  });
  expect(Sentry.captureException).toHaveBeenCalledWith(exception);
});
