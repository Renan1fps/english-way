import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { TeachersService } from '../teachers';
import { statusAfterExpiry } from './domain/expiry';
import { applySubscriptionEvent } from './domain/subscription-event';
import { Subscription } from './entities/subscription.entity';
import type { StoredSubscriptionEvent } from './stored-event';

export type ProviderEvent = StoredSubscriptionEvent & { gateway: string };

/**
 * Every change of subscription status. Each one locks the teacher and writes `subscriptions` and
 * `teachers.subscription_status`, which gating reads, in the same transaction.
 */
@Injectable()
export class SubscriptionLifecycleService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly teachers: TeachersService,
    private readonly clock: Clock,
    private readonly config: AppConfig,
  ) {}

  /** Moves on whoever ran out of trial or grace by `at`. Returns how many changed. */
  async expire(at: Date): Promise<number> {
    let changed = 0;
    for (const teacherId of await this.teachers.findIdsDueForSubscriptionReview(at)) {
      if (await this.expireTeacher(teacherId, at)) changed += 1;
    }
    return changed;
  }

  /** Returns the error code to keep with the event, or null. */
  async apply(event: ProviderEvent, tx: EntityManager): Promise<string | null> {
    const { teacherId, gateway } = event;
    if (!(await this.teachers.lockSubscriptionState(teacherId, tx))) return 'UNKNOWN_TEACHER';
    const subscriptions = new TenantRepository(tx.getRepository(Subscription));
    const [current] = await subscriptions.find(teacherId);
    const next = applySubscriptionEvent(current ?? null, {
      ...event,
      currentPeriodEnd: event.currentPeriodEnd ? new Date(event.currentPeriodEnd) : null,
      occurredAt: new Date(event.occurredAt),
    });
    if (!next) return null;
    const { plan, status, currentPeriodEnd, gatewaySubscriptionId, canceledAt, lastEventAt } = next;
    const row = { plan, status, currentPeriodEnd, gatewaySubscriptionId, canceledAt, lastEventAt };
    await subscriptions.upsert(teacherId, { ...row, gateway }, []);
    await this.teachers.setSubscriptionStatus(teacherId, status, tx);
    return null;
  }

  private expireTeacher(teacherId: string, at: Date): Promise<boolean> {
    return runInTransaction(this.dataSource, async (tx) => {
      // Read again under the lock: a payment may have arrived since the teacher was listed.
      const teacher = await this.teachers.lockSubscriptionState(teacherId, tx);
      if (!teacher) return false;
      const subscriptions = new TenantRepository(tx.getRepository(Subscription));
      const [subscription] = await subscriptions.find(teacherId);
      const { subscriptionStatus: status, trialEndsAt } = teacher;
      const next = statusAfterExpiry(
        { status, trialEndsAt, subscription: subscription ?? null },
        { at, graceDays: this.config.subscriptionGraceDays },
      );
      if (!next) return false;
      await this.teachers.setSubscriptionStatus(teacherId, next, tx);
      if (subscription) {
        const canceledAt = next === 'canceled' ? this.clock.now() : null;
        await tx.update(Subscription, { id: subscription.id }, { status: next, canceledAt });
      }
      return true;
    });
  }
}
