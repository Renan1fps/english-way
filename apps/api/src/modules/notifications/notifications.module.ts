import { Module } from '@nestjs/common';
import { AppConfig } from '../../common/config';
import { createMailer } from './create-mailer';
import { EmailQueue } from './email-queue';
import { Mailer } from './mailer';
import { SendEmailJob } from './send-email.job';

/** Email delivery. It depends on no other module, so that any of them can send. */
@Module({
  providers: [
    { provide: Mailer, inject: [AppConfig], useFactory: createMailer },
    EmailQueue,
    SendEmailJob,
  ],
  exports: [Mailer, EmailQueue],
})
export class NotificationsModule {}
