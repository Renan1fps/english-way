import type { IncomingMessage, ServerResponse } from 'node:http';
import { mock } from 'jest-mock-extended';
import pino from 'pino';
import pinoHttp from 'pino-http';
import request from 'supertest';
import { createServer } from 'node:http';
import { assignRequestId, buildLoggerOptions, REDACT_PATHS } from './logger-options';

function assign(header?: string) {
  const request = { headers: header ? { 'x-request-id': header } : {} } as IncomingMessage;
  const response = mock<ServerResponse>();
  return { requestId: assignRequestId(request, response), response };
}

function logLine(payload: object): string {
  const lines: string[] = [];
  const destination = { write: (line: string) => lines.push(line) };
  pino({ redact: { paths: REDACT_PATHS, censor: '[REDACTED]' } }, destination).info(payload);
  return lines.join('');
}

test('Deve reaproveitar o x-request-id recebido', () => {
  const { requestId, response } = assign('web-123');
  expect(requestId).toBe('web-123');
  expect(response.setHeader).toHaveBeenCalledWith('x-request-id', 'web-123');
});

test.each([undefined, 'a'.repeat(129), 'line\nbreak', '<script>'])(
  'Deve gerar um requestId quando o cabeçalho é "%s"',
  (header) => {
    expect(assign(header).requestId).toMatch(/^[0-9a-f-]{36}$/);
  },
);

test.each([
  ['o cookie', { req: { headers: { cookie: 'th_session=top-secret' } } }],
  ['o cabeçalho authorization', { req: { headers: { authorization: 'Bearer top-secret' } } }],
  ['o set-cookie', { res: { headers: { 'set-cookie': ['th_session=top-secret'] } } }],
  ['a senha', { body: { password: 'top-secret' } }],
  ['o token', { token: 'top-secret' }],
  ['o CPF', { input: { student: { taxId: 'top-secret' } } }],
  ['os parâmetros de uma consulta', { err: { parameters: ['top-secret'] } }],
])('Não deve registrar %s', (_case, payload) => {
  const line = logLine(payload);
  expect(line).toContain('[REDACTED]');
  expect(line).not.toContain('top-secret');
});

test('Não deve registrar o token do convite nas linhas de requisição', async () => {
  const lines: string[] = [];
  const options = buildLoggerOptions({ logLevel: 'info' }).pinoHttp as object;
  const logger = pinoHttp(options, { write: (line: string) => lines.push(line) });
  const server = createServer((incoming, response) => {
    logger(incoming, response);
    response.setHeader('location', 'https://app.test/convite/s3cr3t');
    response.end();
  });
  await request(server)
    .get('/api/v1/auth/invites/s3cr3t?invite=s3cr3t')
    .set('referer', 'https://app.test/convite/s3cr3t');
  expect(lines.join('')).toContain('/auth/invites/[REDACTED]');
  expect(lines.join('')).toContain('"method":"GET"');
  expect(lines.join('')).not.toContain('s3cr3t');
});
