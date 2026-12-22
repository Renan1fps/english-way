import { Module } from '@nestjs/common';
import { SentryModule } from '@sentry/nestjs/setup';
import { ClockModule } from './common/clock';
import { AppConfigModule } from './common/config/app-config.module';
import { CryptoModule } from './common/crypto';
import { HealthModule } from './common/health';
import { JobsModule } from './common/jobs';
import { LoggingModule } from './common/logging/logging.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth';
import { PoliciesModule } from './modules/policies';
import { ContractsModule } from './modules/contracts';
import { StudentsModule } from './modules/students';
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
    AuthModule,
    JobsModule,
    TeachersModule,
    StudentsModule,
    PoliciesModule,
    ContractsModule,
  ],
})
export class AppModule {}
