import './openapi-env';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { buildOpenApiDocument } from './openapi';

const OUTPUT_FILE = resolve(__dirname, '../openapi.json');

async function exportOpenApi(): Promise<void> {
  // Preview mode builds the module graph without instantiating providers: no database needed.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    preview: true,
    logger: ['error'],
  });
  configureApp(app);
  writeFileSync(OUTPUT_FILE, `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`);
  await app.close();
}

void exportOpenApi();
