import { Check, Column, Entity, ForeignKey, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { PlanId } from '../domain/plans';

export const SUBSCRIPTION_STATUSES = ['trialing', 'active', 'past_due', 'canceled'] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

@Entity('teachers')
@Unique('teachers_user_id_key', ['userId'])
@Check(
  'teachers_subscription_status_check',
  `"subscription_status" IN ('trialing', 'active', 'past_due', 'canceled')`,
)
@Check(
  'teachers_subscription_plan_check',
  `"subscription_plan" IN ('inicio', 'profissional', 'sem_limite')`,
)
export class Teacher extends BaseEntity {
  // By name: the users entity belongs to the auth module.
  @ForeignKey('User', { name: 'teachers_user_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'text' })
  displayName!: string;

  @Column({ type: 'text', nullable: true })
  phone!: string | null;

  @Column({ type: 'text', default: 'America/Sao_Paulo' })
  timezone!: string;

  @Column({ type: 'text', default: 'trialing' })
  subscriptionStatus!: SubscriptionStatus;

  /** The plan subscribed to, kept with the status so that limits need no other module. */
  @Column({ type: 'text', nullable: true })
  subscriptionPlan!: PlanId | null;

  @Column({ type: 'timestamptz' })
  trialEndsAt!: Date;

  @Column({ type: 'boolean', default: false })
  platformPaymentsEnabled!: boolean;
}
