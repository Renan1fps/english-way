import { Module } from '@nestjs/common';
import { AuthModule } from '../auth';
import { BillingModule } from '../billing';
import { LessonLogsModule } from '../lesson-logs';
import { NotificationsModule } from '../notifications';
import { SchedulingModule } from '../scheduling';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { ChargeCreatedJob } from './charge-created.job';
import { ChargeEmails } from './charge-emails';
import { ChargeReminderJob } from './charge-reminder.job';
import { LessonReminderJob } from './lesson-reminder.job';
import { ShareController } from './share.controller';
import { ShareService } from './share.service';

/**
 * What notifications say about lessons and charges. Apart from `notifications`, which the other
 * modules import to send email, because this one imports them.
 */
@Module({
  imports: [
    AuthModule,
    BillingModule,
    LessonLogsModule,
    NotificationsModule,
    SchedulingModule,
    StudentsModule,
    TeachersModule,
  ],
  controllers: [ShareController],
  providers: [ShareService, ChargeEmails, ChargeCreatedJob, ChargeReminderJob, LessonReminderJob],
})
export class RemindersModule {}
