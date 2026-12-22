import '../common/config/load-env';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

// A query that cannot get a connection fails instead of waiting for ever behind the transactions
// that hold the whole pool.
const CONNECTION_TIMEOUT_MS = 10_000;

// TypeORM resolves these as globs, which need forward slashes (Windows).
function toGlob(...segments: string[]): string {
  return join(__dirname, ...segments).replaceAll('\\', '/');
}

export function buildDataSourceOptions(url: string | undefined): PostgresConnectionOptions {
  return {
    type: 'postgres',
    url,
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false,
    extra: { connectionTimeoutMillis: CONNECTION_TIMEOUT_MS },
    migrationsRun: false,
    // Ids default to gen_random_uuid(); extensions are created by migrations only.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    entities: [toGlob('..', '**', '*.entity.{ts,js}')],
    migrations: [toGlob('migrations', '*.{ts,js}')],
  };
}

/** The instance the TypeORM CLI uses. The app builds its own from the same options. */
export default new DataSource(buildDataSourceOptions(process.env.DATABASE_URL));
