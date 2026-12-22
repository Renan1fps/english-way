import { JobRegistry } from '../../src/common/jobs';
import type { JobPayloads } from '../../src/common/jobs';
import { InMemoryMailer, Mailer } from '../../src/modules/notifications';
import { createBillingApp } from '../billing/billing-app';
import type { BillingApp } from '../billing/billing-app';
import { runJob } from '../utils';

export function mailerOf({ app }: BillingApp): InMemoryMailer {
  return app.get<InMemoryMailer>(Mailer);
}

/** Runs what was enqueued, as the worker would, including what that enqueues in turn. */
export async function drainJobs({ app, jobs }: BillingApp): Promise<void> {
  while (jobs.jobs.length > 0) {
    const { name, data } = jobs.jobs.shift()!;
    await app.get(JobRegistry).run(name, data as JobPayloads[typeof name]);
  }
}

type CronJob = 'notifications.lesson-reminder' | 'notifications.charge-reminder';

export async function runReminders(context: BillingApp, job: CronJob, scheduledFor: string) {
  await runJob(context.app, job, { scheduledFor });
  await drainJobs(context);
}

export { createBillingApp as createNotificationsApp };
