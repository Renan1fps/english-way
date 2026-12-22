import { Injectable } from '@nestjs/common';
import { CryptoService } from '../../common/crypto';
import { IdempotencyService, JobHandler } from '../../common/jobs';
import { SEND_EMAIL_JOB } from './email-queue';
import type { QueuedEmail } from './email-queue';
import { Mailer } from './mailer';
import type { Mail } from './mailer';

@Injectable()
export class SendEmailJob {
  constructor(
    private readonly mailer: Mailer,
    private readonly idempotency: IdempotencyService,
    private readonly crypto: CryptoService,
  ) {}

  /** A rejection releases the key, so the retry sends it. */
  @JobHandler(SEND_EMAIL_JOB, { retryLimit: 3, retryBackoff: true })
  async send({ idempotencyKey, ...queued }: QueuedEmail): Promise<void> {
    const link = this.crypto.decrypt(queued.data.link);
    const mail = { ...queued, data: { ...queued.data, link } } as Mail;
    await this.idempotency.runIdempotent(idempotencyKey, () =>
      this.mailer.send(mail, { idempotencyKey }),
    );
  }
}
