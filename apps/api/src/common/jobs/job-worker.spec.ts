import * as Sentry from '@sentry/nestjs';
import { mock } from 'jest-mock-extended';
import type { PinoLogger } from 'nestjs-pino';
import type { JobWithMetadata } from 'pg-boss';
import type { JobRegistry, RegisteredJob } from './job-registry';
import { JobWorker } from './job-worker';
import type { PgBossHost } from './pg-boss.host';

jest.mock('@sentry/nestjs', () => ({ captureException: jest.fn() }));

const job: RegisteredJob = {
  name: 'system.heartbeat',
  retryLimit: 3,
  retryBackoff: true,
  cron: '*/5 * * * *',
  tz: 'America/Sao_Paulo',
  handle: () => undefined,
};
const attempt = mock<JobWithMetadata<object>>({
  id: 'job-1',
  createdOn: new Date('2027-01-15T12:05:02.000Z'),
});

function setup() {
  const registry = mock<JobRegistry>();
  const logger = mock<PinoLogger>();
  const worker = new JobWorker(mock<PgBossHost>(), registry, logger);
  return { registry, logger, worker };
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('Deve registrar o job executado com a ocorrência agendada', async () => {
  const { registry, logger, worker } = setup();
  await worker.process(job, { ...attempt, data: {} });
  expect(registry.run).toHaveBeenCalledWith(job.name, {
    scheduledFor: '2027-01-15T12:05:00.000Z',
  });
  expect(logger.info).toHaveBeenCalledWith(
    { job: job.name, jobId: 'job-1', durationMs: expect.any(Number), outcome: 'completed' },
    'Job run',
  );
});

test('Não deve substituir o scheduledFor informado por quem enfileirou', async () => {
  const { registry, worker } = setup();
  const data = { scheduledFor: '2027-01-01T00:00:00.000Z' };
  await worker.process(job, { ...attempt, data });
  expect(registry.run).toHaveBeenCalledWith(job.name, data);
});

test('Não deve alterar os dados de um job sem cron', async () => {
  const { registry, worker } = setup();
  await worker.process({ ...job, cron: undefined }, { ...attempt, data: { value: 'a' } });
  expect(registry.run).toHaveBeenCalledWith(job.name, { value: 'a' });
});

test('Deve registrar a falha e repassar o erro sem os detalhes da consulta', async () => {
  const { registry, logger, worker } = setup();
  const failure = Object.assign(new Error('boom'), { parameters: ['bound-secret'] });
  registry.run.mockRejectedValue(failure);
  const thrown = await worker.process(job, { ...attempt, data: {} }).catch((error) => error);
  expect(thrown).toMatchObject({ message: 'boom', stack: failure.stack });
  expect(thrown).not.toHaveProperty('parameters');
  expect(logger.error).toHaveBeenCalledWith(
    expect.objectContaining({ job: job.name, outcome: 'failed', err: failure }),
    'Job run',
  );
  expect(Sentry.captureException).not.toHaveBeenCalled();
});

test('Deve reportar ao Sentry o job que esgotou as tentativas', () => {
  const { worker } = setup();
  const deadLetter = {
    ...attempt,
    sourceName: 'billing.charge',
    sourceId: 'job-9',
    sourceOutput: { message: 'gateway offline' },
  };
  worker.reportFinalFailure(deadLetter);
  expect(Sentry.captureException).toHaveBeenCalledWith(expect.any(Error), {
    tags: { job: 'billing.charge' },
    extra: { jobId: 'job-9' },
  });
  const [error] = jest.mocked(Sentry.captureException).mock.calls[0]!;
  expect(error).toHaveProperty('message', 'gateway offline');
});
