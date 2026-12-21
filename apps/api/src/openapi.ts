import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { API_PREFIX } from './app.setup';
import { SESSION_COOKIE } from './common/auth';
import { AppConfig } from './common/config';

/** Paths are relative to the /api/v1 server, which is the base URL the web client uses. */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const options = new DocumentBuilder()
    .setTitle('TeacherHub API')
    .setVersion('1.0')
    .addServer(`/${API_PREFIX}`)
    .addCookieAuth(SESSION_COOKIE, undefined, SESSION_COOKIE)
    .build();
  return SwaggerModule.createDocument(app, options, { ignoreGlobalPrefix: true });
}

/**
 * Outside production, serves Swagger UI at /api/v1/docs and the document at /api/v1/docs-json.
 * Must run before the app is initialized, or the routes sit behind the 404 handler.
 */
export function mountApiDocs(app: INestApplication): void {
  if (app.get(AppConfig).isProduction) return;
  SwaggerModule.setup(`${API_PREFIX}/docs`, app, () => buildOpenApiDocument(app));
}
