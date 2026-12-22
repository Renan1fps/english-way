import { Check, Column, Entity, ForeignKey, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { SubscriptionStatus } from '../domain/status';

/** The teacher's own TeacherHub subscription. Exists only once they subscribed. */
@Entity('subscriptions')
@Unique('subscriptions_teacher_id_key', ['teacherId'])
@Check('subscriptions_status_check', `"status" IN ('trialing', 'active', 'past_due', 'canceled')`)
export class Subscription extends BaseEntity {
  // By name: the teachers entity belongs to the teachers module.
  @ForeignKey('Teacher', { name: 'subscriptions_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Column({ type: 'text' })
  plan!: string;

  @Column({ type: 'text' })
  status!: SubscriptionStatus;

  @Column({ type: 'timestamptz', nullable: true })
  currentPeriodEnd!: Date | null;

  @Column({ type: 'text', nullable: true })
  gateway!: string | null;

  @Column({ type: 'text', nullable: true })
  gatewaySubscriptionId!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  gatewaySubscriptionStartedAt!: Date | null;

  /** Set while `status` is still active when the cancellation waits for the period to end. */
  @Column({ type: 'timestamptz', nullable: true })
  canceledAt!: Date | null;

  /** When the newest applied event happened: providers may deliver out of order. */
  @Column({ type: 'timestamptz', nullable: true })
  lastEventAt!: Date | null;
}
