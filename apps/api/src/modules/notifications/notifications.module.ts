import { Module } from '@nestjs/common';
import { AppConfig } from '../../common/config';
import { createMailer } from './create-mailer';
import { Mailer } from './mailer';

@Module({
  providers: [{ provide: Mailer, inject: [AppConfig], useFactory: createMailer }],
  exports: [Mailer],
})
export class NotificationsModule {}
