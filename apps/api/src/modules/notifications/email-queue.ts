import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { CryptoService } from '../../common/crypto';
import { JobsService } from '../../common/jobs';
import type { Mail } from './mailer';

export const SEND_EMAIL_JOB = 'notifications.send-email';

export type QueuedEmail = Mail & { idempotencyKey: string };

declare module '../../common/jobs' {
  interface JobPayloads {
    'notifications.send-email': QueuedEmail;
  }
}

export type Delivery = {
  /** One email per key, however often it is asked for. */
  idempotencyKey: string;
  /** The email goes out only if this transaction commits. */
  tx?: EntityManager;
};

/** How the application sends email: from a job, with retries, never inside a request. */
@Injectable()
export class EmailQueue {
  constructor(
    private readonly jobs: JobsService,
    private readonly crypto: CryptoService,
  ) {}

  async enqueue(mail: Mail, { idempotencyKey, tx }: Delivery): Promise<void> {
    // Some links carry a single-use token, which the queue table must not hold in the clear.
    const data = { ...mail.data, link: this.crypto.encrypt(mail.data.link) };
    const queued = { ...mail, data, idempotencyKey } as QueuedEmail;
    await this.jobs.enqueue(SEND_EMAIL_JOB, queued, { tx });
  }
}
