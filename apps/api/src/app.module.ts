import { Module } from '@nestjs/common';
import { SentryModule } from '@sentry/nestjs/setup';
import { ClockModule } from './common/clock';
import { AppConfigModule } from './common/config/app-config.module';
import { CryptoModule } from './common/crypto';
import { HealthModule } from './common/health';
import { JobsModule } from './common/jobs';
import { LoggingModule } from './common/logging/logging.module';
import { StorageModule } from './common/storage';
import { DatabaseModule } from './database/database.module';
import { AccountModule } from './modules/account';
import { AuthModule } from './modules/auth';
import { OnboardingModule } from './modules/onboarding';
import { OperationsModule } from './modules/operations';
import { LessonLogsModule } from './modules/lesson-logs';
import { CalendarModule } from './modules/calendar';
import { BillingModule } from './modules/billing';
import { MaterialsModule } from './modules/materials';
import { PoliciesModule } from './modules/policies';
import { RemindersModule } from './modules/reminders';
import { SchedulingModule } from './modules/scheduling';
import { ContractsModule } from './modules/contracts';
import { StudentsModule } from './modules/students';
import { SubscriptionsModule } from './modules/subscriptions';
import { TeachersModule } from './modules/teachers';

@Module({
  imports: [
    SentryModule.forRoot(),
    AppConfigModule,
    LoggingModule,
    DatabaseModule,
    ClockModule,
    CryptoModule,
    HealthModule,
    StorageModule,
    AuthModule,
    JobsModule,
    TeachersModule,
    StudentsModule,
    PoliciesModule,
    ContractsModule,
    MaterialsModule,
    SchedulingModule,
    LessonLogsModule,
    CalendarModule,
    BillingModule,
    RemindersModule,
    SubscriptionsModule,
    AccountModule,
    OnboardingModule,
    OperationsModule,
  ],
})
export class AppModule {}
