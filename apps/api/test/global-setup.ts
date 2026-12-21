import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../src/database/data-source';
import { buildTestEnv } from './utils/test-env';

export const POSTGRES_IMAGE = 'postgres:16-alpine';

export type TestGlobals = typeof globalThis & { postgres?: StartedPostgreSqlContainer };

async function migrate(url: string): Promise<void> {
  const dataSource = new DataSource(buildDataSourceOptions(url));
  await dataSource.initialize();
  try {
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}

/** One PostgreSQL container per run. Test workers inherit the environment set here. */
export default async function globalSetup(): Promise<void> {
  const postgres = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  (globalThis as TestGlobals).postgres = postgres;
  Object.assign(process.env, buildTestEnv(postgres.getConnectionUri()));
  await migrate(postgres.getConnectionUri());
}
