import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../../src/database/data-source';

const SCRATCH_DATABASE = 'migrations_up_down';

async function withDataSource<T>(url: string, work: (dataSource: DataSource) => Promise<T>) {
  const dataSource = new DataSource(buildDataSourceOptions(url));
  await dataSource.initialize();
  try {
    return await work(dataSource);
  } finally {
    await dataSource.destroy();
  }
}

async function listSchemaObjects(dataSource: DataSource): Promise<string[]> {
  const rows: { name: string }[] = await dataSource.query(`
    SELECT extname AS name FROM pg_extension WHERE extname <> 'plpgsql'
    UNION ALL SELECT proname FROM pg_proc WHERE proname = 'set_updated_at'
    UNION ALL SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  `);
  return rows.map((row) => row.name).sort();
}

describe('Migrações', () => {
  const adminUrl = process.env.DATABASE_URL ?? '';
  const scratchUrl = Object.assign(new URL(adminUrl), { pathname: SCRATCH_DATABASE }).toString();

  beforeAll(async () => {
    await withDataSource(adminUrl, (admin) => admin.query(`CREATE DATABASE ${SCRATCH_DATABASE}`));
  });

  afterAll(async () => {
    await withDataSource(adminUrl, (admin) => admin.query(`DROP DATABASE ${SCRATCH_DATABASE}`));
  });

  test('Deve aplicar e reverter todas as migrações', async () => {
    await withDataSource(scratchUrl, async (dataSource) => {
      const applied = await dataSource.runMigrations();
      expect(await listSchemaObjects(dataSource)).toEqual(
        expect.arrayContaining(['citext', 'pgcrypto', 'set_updated_at']),
      );
      for (let undone = 0; undone < applied.length; undone += 1) {
        await dataSource.undoLastMigration();
      }
      expect(await listSchemaObjects(dataSource)).toEqual(['migrations']);
      expect(await dataSource.runMigrations()).toHaveLength(applied.length);
    });
  });

  test('Deve atualizar updated_at pelo gatilho set_updated_at', async () => {
    await withDataSource(scratchUrl, async (dataSource) => {
      await dataSource.runMigrations();
      await dataSource.query(`
        CREATE TABLE trigger_probe (id int, updated_at timestamptz NOT NULL);
        CREATE TRIGGER trigger_probe_set_updated_at BEFORE UPDATE ON trigger_probe
          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
        INSERT INTO trigger_probe VALUES (1, '2000-01-01');
        UPDATE trigger_probe SET id = 2;
      `);
      const [row] = await dataSource.query('SELECT updated_at FROM trigger_probe');
      expect(row.updated_at.getUTCFullYear()).toBeGreaterThan(2000);
      await dataSource.query('DROP TABLE trigger_probe');
    });
  });
});
