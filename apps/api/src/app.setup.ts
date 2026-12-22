import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { raw } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { createValidationPipe, ProblemDetailsFilter } from './common/errors';

export const API_PREFIX = 'api/v1';

// One reverse proxy sits in front of the API.
const TRUSTED_PROXY_HOPS = 1;

/** HTTP behavior shared by the server, the tests and the OpenAPI export. CORS stays off. */
export function configureApp(app: NestExpressApplication): void {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix(API_PREFIX);
  app.set('trust proxy', TRUSTED_PROXY_HOPS);
  app.use(helmet());
  app.use(cookieParser());
  // Webhook signatures cover the exact bytes, so these bodies are not parsed.
  app.use(`/${API_PREFIX}/webhooks`, raw({ type: () => true }));
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableShutdownHooks();
}
