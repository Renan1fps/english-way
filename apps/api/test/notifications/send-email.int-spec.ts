import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PgBoss } from 'pg-boss';
import { setTimeout as sleep } from 'node:timers/promises';
import { DataSource } from 'typeorm';
import { Clock, FixedClock } from '../../src/common/clock';
import { PgBossHost } from '../../src/common/jobs/pg-boss.host';
import { EmailQueue, InMemoryMailer, Mailer } from '../../src/modules/notifications';
import type { Mail } from '../../src/modules/notifications';
import { WorkerModule } from '../../src/worker.module';
import { truncateAll } from '../utils';

const QUEUE = 'notifications.send-email';
const POLL_MS = 100;
const WAIT_LIMIT_MS = 20_000;
const RECIPIENT = 'retry@example.com';
const LINK = 'http://localhost:3001/redefinir-senha?token=secret-token';

/** Fails the first delivery to the recipient of this test. */
class FlakyMailer extends InMemoryMailer {
  attempts = 0;

  async send(mail: Mail): Promise<void> {
    if (mail.to !== RECIPIENT) return;
    this.attempts += 1;
    if (this.attempts === 1) throw new Error('smtp down');
    await super.send(mail);
  }
}

async function waitFor(condition: () => boolean): Promise<void> {
  for (let waited = 0; waited < WAIT_LIMIT_MS; waited += POLL_MS) {
    if (condition()) return;
    await sleep(POLL_MS);
  }
  throw new Error('Condition not met in time');
}

describe('notifications.send-email', () => {
  const mailer = new FlakyMailer();
  let app: INestApplicationContext;
  let boss: PgBoss;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [WorkerModule] })
      .overrideProvider(Clock)
      .useValue(new FixedClock())
      .overrideProvider(Mailer)
      .useValue(mailer)
      .compile();
    app = await moduleRef.init();
    boss = app.get(PgBossHost).boss;
  });

  afterAll(async () => {
    // The consumer stops first: deleting a job that it holds can deadlock.
    await boss.offWork(QUEUE);
    await boss.deleteAllJobs(QUEUE);
    await app.close();
    await truncateAll();
  });

  test('Deve tentar de novo após uma falha e enviar uma única vez', async () => {
    const mail: Mail = {
      to: RECIPIENT,
      template: 'password-reset',
      data: { name: 'Ana', link: LINK },
    };
    const emails = app.get(EmailQueue);
    await emails.enqueue(mail, { idempotencyKey: 'retry:1' });
    const [queued] = await boss.findJobs(QUEUE, { data: { idempotencyKey: 'retry:1' } });
    expect(JSON.stringify(queued!.data)).not.toContain('secret-token');
    await waitFor(() => mailer.sent.length === 1);
    expect(mailer.attempts).toBe(2);
    expect(mailer.sent).toEqual([mail]);
    await emails.enqueue(mail, { idempotencyKey: 'retry:1' });
    // Longer than the worker's polling interval, so the repeat was taken.
    await sleep(5_000);
    expect(mailer.sent).toHaveLength(1);
    const runs = await app
      .get(DataSource)
      .query(`SELECT key, job FROM job_runs WHERE key = 'retry:1'`);
    expect(runs).toEqual([{ key: 'retry:1', job: QUEUE }]);
  });
});
