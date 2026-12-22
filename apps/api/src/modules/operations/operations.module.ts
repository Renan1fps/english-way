import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertsService } from './alerts.service';
import { DevJobsController } from './dev-jobs.controller';
import { DailyMetric } from './entities/daily-metric.entity';
import { CheckChargesGeneratedJob } from './jobs/check-charges-generated.job';
import { CheckWebhooksJob } from './jobs/check-webhooks.job';
import { DailyMetricsJob } from './jobs/daily-metrics.job';
import { ServerErrorRate, ServerErrorRateMiddleware } from './server-error-rate';

/** Alerts, product metrics and the test-only job trigger. */
@Module({
  imports: [TypeOrmModule.forFeature([DailyMetric])],
  controllers: [DevJobsController],
  providers: [
    AlertsService,
    ServerErrorRate,
    CheckChargesGeneratedJob,
    CheckWebhooksJob,
    DailyMetricsJob,
  ],
})
export class OperationsModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(ServerErrorRateMiddleware).forRoutes('{*path}');
  }
}
