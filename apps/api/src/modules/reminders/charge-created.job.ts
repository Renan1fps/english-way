import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobHandler, JobsService } from '../../common/jobs';
import { ChargeHooks, ChargesService } from '../billing';
import { ChargeEmails } from './charge-emails';

const CHARGE_CREATED_JOB = 'notifications.charge-created';

type ChargeCreated = { teacherId: string; chargeId: string };

declare module '../../common/jobs' {
  interface JobPayloads {
    'notifications.charge-created': ChargeCreated;
  }
}

/**
 * Tells the student about a new charge. The hook only queues, in the charge's transaction, so
 * that the email is composed after the commit and cannot fail or slow the billing.
 */
@Injectable()
export class ChargeCreatedJob implements OnModuleInit {
  constructor(
    private readonly hooks: ChargeHooks,
    private readonly jobs: JobsService,
    private readonly charges: ChargesService,
    private readonly chargeEmails: ChargeEmails,
  ) {}

  onModuleInit(): void {
    this.hooks.register({
      onCreated: ({ id, teacherId }, tx) =>
        this.jobs.enqueue(CHARGE_CREATED_JOB, { teacherId, chargeId: id }, { tx }),
    });
  }

  @JobHandler(CHARGE_CREATED_JOB)
  async notify({ teacherId, chargeId }: ChargeCreated): Promise<void> {
    const charge = await this.charges.getById(teacherId, chargeId);
    // Paid or canceled before the queue got to it.
    if (charge.status === 'paid' || charge.status === 'canceled') return;
    await this.chargeEmails.send(charge, { template: 'charge-created', kind: 'created' });
  }
}
