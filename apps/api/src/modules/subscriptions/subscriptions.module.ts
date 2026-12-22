import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BillingModule } from '../billing';
import { TeachersModule } from '../teachers';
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

@Module({
  imports: [TypeOrmModule.forFeature([Subscription]), TeachersModule, BillingModule],
  controllers: [SubscriptionsController, SubscriptionWebhooksController],
  providers: [
    // The fake is the only adapter until the provider is chosen (ADR-006).
    FakeSubscriptionBilling,
    { provide: SubscriptionBilling, useExisting: FakeSubscriptionBilling },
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
