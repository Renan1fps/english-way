import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull, LessThan, Not } from 'typeorm';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { runInTransaction } from '../../common/db';
import { JobsService } from '../../common/jobs';
import { TenantRepository } from '../../common/tenant';
import { CalendarConnectionsService } from '../calendar';
import { findPlan, hasFeature, TeachersService } from '../teachers';
import type { PlanHolder, PlanId } from '../teachers';
import { statusAfterExpiry } from './domain/expiry';
import { applySubscriptionEvent } from './domain/subscription-event';
import type { SubscriptionState } from './domain/subscription-event';
import { Subscription } from './entities/subscription.entity';
import { CANCEL_AT_PROVIDER_JOB } from './jobs/cancel-at-provider.job';
import type { StoredSubscriptionEvent } from './stored-event';

export type ProviderEvent = StoredSubscriptionEvent & { gateway: string };

type AppliedEvent = {
  teacherId: string;
  gateway: string;
  state: SubscriptionState;
  replaced: string | null;
  before: PlanHolder;
};

function toChange(event: ProviderEvent) {
  return {
    ...event,
    subscriptionStartedAt: new Date(event.subscriptionStartedAt),
    currentPeriodEnd: event.currentPeriodEnd ? new Date(event.currentPeriodEnd) : null,
    occurredAt: new Date(event.occurredAt),
  };
}

/**
 * Every change of subscription status. Each one locks the teacher and writes `subscriptions` and
 * the teacher's status and plan, which gating reads, in the same transaction.
 */
@Injectable()
export class SubscriptionLifecycleService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly teachers: TeachersService,
    private readonly calendar: CalendarConnectionsService,
    private readonly clock: Clock,
    private readonly config: AppConfig,
    private readonly jobs: JobsService,
  ) {}

  /** Moves on whoever ran out of trial, grace or canceled period by `at`. Returns how many. */
  async expire(at: Date): Promise<number> {
    const due = await this.teachers.findIdsDueForSubscriptionReview(at);
    const ending = await this.dataSource.getRepository(Subscription).find({
      select: { teacherId: true },
      where: { status: 'active', canceledAt: Not(IsNull()), currentPeriodEnd: LessThan(at) },
    });
    let changed = 0;
    for (const teacherId of new Set([...due, ...ending.map((row) => row.teacherId)])) {
      if (await this.expireTeacher(teacherId, at)) changed += 1;
    }
    return changed;
  }

  /** Returns the error code to keep with the event, or null. */
  async apply(event: ProviderEvent, tx: EntityManager): Promise<string | null> {
    const { teacherId, gateway, gatewaySubscriptionId } = event;
    if (!findPlan(event.planId)) return 'UNKNOWN_PLAN';
    const before = await this.teachers.lockSubscriptionState(teacherId, tx);
    if (!before) {
      // Paid at a checkout left open by a teacher who has since deleted the account.
      if (event.type === 'activated') await this.cancelAtProvider(gatewaySubscriptionId, tx);
      return 'UNKNOWN_TEACHER';
    }
    const subscriptions = new TenantRepository(tx.getRepository(Subscription));
    const [current] = await subscriptions.find(teacherId);
    const outcome = applySubscriptionEvent(current ?? null, toChange(event));
    if (outcome.kind === 'cancel_stray') await this.cancelAtProvider(gatewaySubscriptionId, tx);
    if (outcome.kind !== 'apply') return null;
    const { state, replaced } = outcome;
    await this.save({ teacherId, gateway, state, replaced, before }, tx);
    return null;
  }

  /**
   * Stops future charges and keeps access until what was paid runs out. The provider is told by a
   * job stored with the change, so that its confirmation finds the change already made.
   */
  cancelAtPeriodEnd(teacherId: string): Promise<boolean> {
    return runInTransaction(this.dataSource, async (tx) => {
      await this.teachers.lockSubscriptionState(teacherId, tx);
      const subscriptions = new TenantRepository(tx.getRepository(Subscription));
      const [current] = await subscriptions.find(teacherId);
      if (!current?.gatewaySubscriptionId || current.status === 'canceled') return false;
      if (current.canceledAt) return true;
      const now = this.clock.now();
      const changes = { canceledAt: now, lastEventAt: now };
      await tx.update(Subscription, { id: current.id }, changes);
      await this.cancelAtProvider(current.gatewaySubscriptionId, tx);
      return true;
    });
  }

  private async save(applied: AppliedEvent, tx: EntityManager): Promise<void> {
    const { teacherId, gateway, state, replaced, before } = applied;
    const subscriptions = new TenantRepository(tx.getRepository(Subscription));
    await subscriptions.upsert(teacherId, { ...state, gateway }, []);
    const subscriptionPlan = state.plan as PlanId;
    const after = { subscriptionStatus: state.status, subscriptionPlan };
    await this.teachers.setSubscription(teacherId, after, tx);
    // One subscription per teacher: the one this replaces must not charge again.
    if (replaced) await this.cancelAtProvider(replaced, tx);
    // Lessons changed while the plan had no calendar were not synced.
    if (!hasFeature(before, 'calendar') && hasFeature(after, 'calendar')) {
      await this.calendar.resyncIfConnected(teacherId, tx);
    }
  }

  private cancelAtProvider(gatewaySubscriptionId: string, tx: EntityManager): Promise<void> {
    return this.jobs.enqueue(CANCEL_AT_PROVIDER_JOB, { gatewaySubscriptionId }, { tx });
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
      if (subscription) await this.expireSubscription(subscription, next, tx);
      return true;
    });
  }

  private async expireSubscription(
    { id, canceledAt, gatewaySubscriptionId }: Subscription,
    status: 'past_due' | 'canceled',
    tx: EntityManager,
  ): Promise<void> {
    const endedAt = status === 'canceled' ? (canceledAt ?? this.clock.now()) : null;
    await tx.update(Subscription, { id }, { status, canceledAt: endedAt });
    if (status === 'canceled' && gatewaySubscriptionId) {
      await this.cancelAtProvider(gatewaySubscriptionId, tx);
    }
  }
}
