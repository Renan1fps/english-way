import type { InjectionToken, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { Clock, FixedClock } from '../../src/common/clock';
import { mountApiDocs } from '../../src/openapi';

export type TestAppOverrides = {
  /** Replaces providers, for example a mailer with its in-memory fake. */
  providers?: { provide: InjectionToken; useValue: unknown }[];
  /** Adds controllers that only exist in a test. */
  controllers?: Type[];
  /** Adds modules that only exist in a test, to use what a module exports. */
  imports?: Type[];
  /** Adds job handlers that only exist in a test. */
  jobHandlers?: Type[];
};

/** Boots the whole application against the test database, with a clock the test controls. */
export async function createTestApp(overrides: TestAppOverrides = {}) {
  const clock = new FixedClock();
  const builder = Test.createTestingModule({
    imports: [AppModule, ...(overrides.imports ?? [])],
    controllers: overrides.controllers ?? [],
    providers: overrides.jobHandlers ?? [],
  });
  builder.overrideProvider(Clock).useValue(clock);
  for (const { provide, useValue } of overrides.providers ?? []) {
    builder.overrideProvider(provide).useValue(useValue);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  mountApiDocs(app);
  await app.init();
  return { app, clock, http: request.agent(app.getHttpServer()), dataSource: app.get(DataSource) };
}
