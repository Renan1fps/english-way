import { Clock, FIXED_CLOCK_START } from '../src/common/clock';
import { CryptoService } from '../src/common/crypto';
import { createTestApp, truncateAll } from './utils';

test('Deve iniciar a aplicação com o relógio fixo e os provedores substituídos', async () => {
  const fake = { encrypt: () => 'fake' };
  const { app, clock, dataSource } = await createTestApp({
    providers: [{ provide: CryptoService, useValue: fake }],
  });
  try {
    expect(app.get(Clock)).toBe(clock);
    expect(clock.now()).toEqual(new Date(FIXED_CLOCK_START));
    expect(app.get(CryptoService)).toBe(fake);
    expect(dataSource.isInitialized).toBe(true);
  } finally {
    await app.close();
  }
});

test('Deve esvaziar as tabelas sem apagar o histórico de migrações', async () => {
  const { app, dataSource } = await createTestApp();
  try {
    await dataSource.query('CREATE TABLE truncate_probe (id int)');
    await dataSource.query('INSERT INTO truncate_probe VALUES (1)');
    await truncateAll();
    const rows = await dataSource.query('SELECT * FROM truncate_probe');
    const migrations = await dataSource.query('SELECT * FROM migrations');
    expect(rows).toEqual([]);
    expect(migrations.length).toBeGreaterThan(0);
  } finally {
    await dataSource.query('DROP TABLE IF EXISTS truncate_probe');
    await app.close();
  }
});
