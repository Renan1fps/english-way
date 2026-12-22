import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { ProblemException } from '../../common/errors';
import { TenantRepository } from '../../common/tenant';
import { FAKE_PROVIDER } from '../billing';
import { TeachersService } from '../teachers';
import { daysLeftInTrial } from './domain/expiry';
import type { CheckoutDto, SubscriptionDto } from './dto/subscription.dto';
import { Subscription } from './entities/subscription.entity';
import { SubscriptionBilling } from './subscription-billing.port';

export type CheckoutRequest = { teacherId: string; email: string; planId: string };

@Injectable()
export class SubscriptionsService {
  private readonly subscriptions: TenantRepository<Subscription>;

  constructor(
    @InjectRepository(Subscription) repository: Repository<Subscription>,
    private readonly teachers: TeachersService,
    private readonly billing: SubscriptionBilling,
    private readonly config: AppConfig,
    private readonly clock: Clock,
  ) {
    this.subscriptions = new TenantRepository(repository);
  }

  async get(teacherId: string): Promise<SubscriptionDto> {
    const { subscriptionStatus: status, trialEndsAt } = await this.teachers.getById(teacherId);
    const [subscription] = await this.subscriptions.find(teacherId);
    return {
      status,
      plan: subscription?.plan ?? null,
      trialEndsAt,
      daysLeftInTrial: daysLeftInTrial(status, trialEndsAt, this.clock.now()),
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      checkoutAvailable: this.billing.name !== FAKE_PROVIDER,
      plans: this.config.subscriptionPlans,
    };
  }

  /** Stops the billing of a teacher who is about to be deleted. */
  async cancelForDeletion(teacherId: string): Promise<void> {
    const [subscription] = await this.subscriptions.find(teacherId);
    // Also when canceled here: the provider may still be retrying a failed payment.
    if (!subscription?.gatewaySubscriptionId) return;
    await this.billing.cancelSubscription(subscription.gatewaySubscriptionId);
  }

  /** Nothing changes here: the subscription starts when the provider's webhook says so. */
  async checkout({ teacherId, email, planId }: CheckoutRequest): Promise<CheckoutDto> {
    const plan = this.config.subscriptionPlans.find((candidate) => candidate.id === planId);
    if (!plan) {
      throw new ProblemException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'PLAN_NOT_FOUND',
        'There is no such plan',
      );
    }
    const { subscriptionStatus } = await this.teachers.getById(teacherId);
    if (subscriptionStatus === 'active') {
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'SUBSCRIPTION_ACTIVE',
        'The subscription is already active',
      );
    }
    return this.billing.createCheckout({ teacherId, email, plan });
  }
}
