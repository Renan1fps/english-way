import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from '../../common/config';
import { BillingModule } from '../billing';
import { CalendarModule } from '../calendar';
import { TeachersModule } from '../teachers';
import { AbacatePaySubscriptionBilling } from './abacatepay/abacatepay-subscription.billing';
import { ABACATEPAY_FETCH } from './abacatepay/abacatepay.client';
import type { Fetch } from './abacatepay/abacatepay.client';
import { Subscription } from './entities/subscription.entity';
import { FakeSubscriptionBilling } from './fake-subscription.billing';
import { CancelAtProviderJob } from './jobs/cancel-at-provider.job';
import { ExpireTrialsJob } from './jobs/expire-trials.job';
import { ProcessSubscriptionEventJob } from './jobs/process-event.job';
import { SubscriptionAccessPolicy } from './subscription-access.policy';
import { SubscriptionBilling } from './subscription-billing.port';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { SubscriptionWebhooksController } from './subscription-webhooks.controller';
import { SubscriptionWebhooksService } from './subscription-webhooks.service';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

/** The provider of the configuration: the fake one for development and tests, or AbacatePay. */
function chooseBilling(
  config: AppConfig,
  fake: FakeSubscriptionBilling,
  fetch: Fetch,
): SubscriptionBilling {
  const settings = config.abacatepay;
  if (!settings) return fake;
  return new AbacatePaySubscriptionBilling({ ...settings, appUrl: config.appUrl }, fetch);
}

@Module({
  imports: [
    TypeOrmModule.forFeature([Subscription]),
    TeachersModule,
    BillingModule,
    CalendarModule,
  ],
  controllers: [SubscriptionsController, SubscriptionWebhooksController],
  providers: [
    FakeSubscriptionBilling,
    { provide: ABACATEPAY_FETCH, useValue: fetch },
    {
      provide: SubscriptionBilling,
      useFactory: chooseBilling,
      inject: [AppConfig, FakeSubscriptionBilling, ABACATEPAY_FETCH],
    },
    SubscriptionsService,
    SubscriptionLifecycleService,
    SubscriptionWebhooksService,
    SubscriptionAccessPolicy,
    ProcessSubscriptionEventJob,
    ExpireTrialsJob,
    CancelAtProviderJob,
  ],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
