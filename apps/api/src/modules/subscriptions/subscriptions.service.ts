import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { ProblemException } from '../../common/errors';
import { TenantRepository } from '../../common/tenant';
import { FAKE_PROVIDER } from '../billing';
import { entitlementsOf, findPlan, PLANS, TeachersService } from '../teachers';
import type { PlanId } from '../teachers';
import { daysLeftInTrial } from './domain/expiry';
import type { CheckoutDto, SubscriptionDto } from './dto/subscription.dto';
import { Subscription } from './entities/subscription.entity';
import { SubscriptionBilling } from './subscription-billing.port';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

export type CheckoutRequest = { teacherId: string; email: string; planId: string };

@Injectable()
export class SubscriptionsService {
  private readonly subscriptions: TenantRepository<Subscription>;

  constructor(
    @InjectRepository(Subscription) repository: Repository<Subscription>,
    private readonly teachers: TeachersService,
    private readonly billing: SubscriptionBilling,
    private readonly lifecycle: SubscriptionLifecycleService,
    private readonly clock: Clock,
  ) {
    this.subscriptions = new TenantRepository(repository);
  }

  async get(teacherId: string): Promise<SubscriptionDto> {
    const teacher = await this.teachers.getById(teacherId);
    const { subscriptionStatus: status, subscriptionPlan: plan, trialEndsAt } = teacher;
    const [subscription] = await this.subscriptions.find(teacherId);
    const isEnding = Boolean(subscription?.canceledAt) && status !== 'canceled';
    return {
      status,
      plan,
      trialEndsAt,
      daysLeftInTrial: daysLeftInTrial(status, trialEndsAt, this.clock.now()),
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: isEnding,
      ...entitlementsOf(teacher),
      checkoutAvailable: this.billing.name !== FAKE_PROVIDER,
      plans: [...PLANS],
    };
  }

  /** Stops the billing of a teacher who is about to be deleted. */
  async cancelForDeletion(teacherId: string): Promise<void> {
    const [subscription] = await this.subscriptions.find(teacherId);
    // Also when canceled here: the provider may still be retrying a failed payment.
    if (!subscription?.gatewaySubscriptionId) return;
    await this.billing.cancelSubscription(subscription.gatewaySubscriptionId);
  }

  async cancel(teacherId: string): Promise<SubscriptionDto> {
    if (!(await this.lifecycle.cancelAtPeriodEnd(teacherId))) {
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'NO_ACTIVE_SUBSCRIPTION',
        'There is no subscription to cancel',
      );
    }
    return this.get(teacherId);
  }

  /**
   * Nothing changes here: the subscription starts when the provider's webhook says so, and only
   * then is the one it replaces canceled.
   */
  async checkout({ teacherId, email, planId }: CheckoutRequest): Promise<CheckoutDto> {
    const plan = findPlan(planId);
    if (!plan) {
      throw new ProblemException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'PLAN_NOT_FOUND',
        'There is no such plan',
      );
    }
    if (await this.isSubscribedTo(teacherId, plan.id)) {
      throw new ProblemException(
        HttpStatus.CONFLICT,
        'SUBSCRIPTION_ACTIVE',
        'The subscription to this plan is already active',
      );
    }
    return this.billing.createCheckout({ teacherId, email, plan });
  }

  /** A subscription on its way out may be taken again. */
  private async isSubscribedTo(teacherId: string, planId: PlanId): Promise<boolean> {
    const teacher = await this.teachers.getById(teacherId);
    if (teacher.subscriptionStatus !== 'active' || teacher.subscriptionPlan !== planId)
      return false;
    const [subscription] = await this.subscriptions.find(teacherId);
    return !subscription?.canceledAt;
  }
}
