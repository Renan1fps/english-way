import { Check, Column, Entity, ForeignKey, Index, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { CollectionMode } from '../../contracts';
import type { ChargeStatus } from '../domain/charge-status';

export const CHARGE_KINDS = ['monthly', 'pack', 'per_lesson', 'one_off'] as const;
export const PAID_VIA = ['platform', 'offline'] as const;

export type ChargeKind = (typeof CHARGE_KINDS)[number];
export type PaidVia = (typeof PAID_VIA)[number];

export const GATEWAY_ERRORS = [
  'PAYMENT_ACCOUNT_MISSING',
  'PAYER_EMAIL_MISSING',
  'PAYER_TAX_ID_MISSING',
  'GATEWAY_UNAVAILABLE',
] as const;

export type GatewayError = (typeof GATEWAY_ERRORS)[number];

@Entity('charges')
// At most one charge per contract and period, however often the jobs run.
@Unique('charges_contract_id_period_start_key', ['contractId', 'periodStart'])
@Index('charges_teacher_id_status_due_on_idx', ['teacherId', 'status', 'dueOn'])
@Index('charges_gateway_gateway_charge_id_key', ['gateway', 'gatewayChargeId'], {
  unique: true,
  where: '"gateway_charge_id" IS NOT NULL',
})
@Check('charges_amount_cents_check', `"amount_cents" > 0`)
@Check('charges_status_check', `"status" IN ('pending', 'paid', 'overdue', 'canceled')`)
@Check('charges_collection_mode_check', `"collection_mode" IN ('platform', 'offline')`)
@Check('charges_paid_via_check', `"paid_via" IN ('platform', 'offline')`)
@Check('charges_kind_check', `"kind" IN ('monthly', 'pack', 'per_lesson', 'one_off')`)
export class Charge extends BaseEntity {
  @ForeignKey('Teacher', { name: 'charges_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('charges_student_id_idx')
  @ForeignKey('Student', { name: 'charges_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  @ForeignKey('Contract', { name: 'charges_contract_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid', nullable: true })
  contractId!: string | null;

  @Column({ type: 'int' })
  amountCents!: number;

  @Column({ type: 'date' })
  dueOn!: string;

  @Column({ type: 'date', nullable: true })
  periodStart!: string | null;

  @Column({ type: 'date', nullable: true })
  periodEnd!: string | null;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'text', default: 'pending' })
  status!: ChargeStatus;

  @Column({ type: 'text' })
  collectionMode!: CollectionMode;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  paidVia!: PaidVia | null;

  @Column({ type: 'text', nullable: true })
  gateway!: string | null;

  @Column({ type: 'text', nullable: true })
  gatewayChargeId!: string | null;

  @Column({ type: 'text', nullable: true })
  paymentUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  pixCopyPaste!: string | null;

  /** Why the platform could not issue the payment link, for the teacher. */
  @Column({ type: 'text', nullable: true })
  gatewayError!: GatewayError | null;

  @Column({ type: 'text' })
  kind!: ChargeKind;
}
