import { Module } from '@nestjs/common';
import { SentryModule } from '@sentry/nestjs/setup';
import { ClockModule } from './common/clock';
import { AppConfigModule } from './common/config/app-config.module';
import { CryptoModule } from './common/crypto';
import { HealthModule } from './common/health';
import { LoggingModule } from './common/logging/logging.module';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    SentryModule.forRoot(),
    AppConfigModule,
    LoggingModule,
    DatabaseModule,
    ClockModule,
    CryptoModule,
    HealthModule,
  ],
})
export class AppModule {}
