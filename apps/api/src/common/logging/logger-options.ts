import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { AppConfig } from '../config';
import { maskInviteTokensDeep, maskRequest } from './mask-invite-tokens';

export const REQUEST_ID_HEADER = 'x-request-id';

const REQUEST_ID_PATTERN = /^[\w.-]{1,128}$/;
const SECRET_FIELDS = ['password', 'token', 'taxId'];

export const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  // Webhook signatures.
  'req.headers["x-fake-signature"]',
  'req.headers["x-webhook-signature"]',
  'req.headers["x-webhook-secret"]',
  'res.headers["set-cookie"]',
  // Query errors carry the bound values.
  'err.parameters',
  'err.driverError.parameters',
  ...SECRET_FIELDS.flatMap((field) => [field, `*.${field}`, `*.*.${field}`]),
];

/** Reuses the caller's id when it is safe to log, so a request can be traced across services. */
export function assignRequestId(request: IncomingMessage, response: ServerResponse): string {
  const incoming = request.headers[REQUEST_ID_HEADER];
  const requestId =
    typeof incoming === 'string' && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
  response.setHeader(REQUEST_ID_HEADER, requestId);
  return requestId;
}

export function buildLoggerOptions(config: Pick<AppConfig, 'logLevel'>): Params {
  return {
    // The default route '*' is no longer valid path syntax under a global prefix.
    forRoutes: ['{*path}'],
    pinoHttp: {
      level: config.logLevel,
      genReqId: assignRequestId,
      // Every line written during a request carries its requestId.
      quietReqLogger: true,
      customAttributeKeys: { reqId: 'requestId' },
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
      serializers: { req: maskRequest, res: maskInviteTokensDeep },
    },
  };
}
