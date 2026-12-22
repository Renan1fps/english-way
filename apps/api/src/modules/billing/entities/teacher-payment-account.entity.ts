import { Check, Column, Entity, ForeignKey, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';

export const PAYMENT_ACCOUNT_STATUSES = ['pending', 'active', 'disabled'] as const;

export type PaymentAccountStatus = (typeof PAYMENT_ACCOUNT_STATUSES)[number];

@Entity('teacher_payment_accounts')
@Unique('teacher_payment_accounts_teacher_id_gateway_key', ['teacherId', 'gateway'])
@Check('teacher_payment_accounts_status_check', `"status" IN ('pending', 'active', 'disabled')`)
export class TeacherPaymentAccount extends BaseEntity {
  @ForeignKey('Teacher', { name: 'teacher_payment_accounts_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Column({ type: 'text' })
  gateway!: string;

  @Column({ type: 'text' })
  externalAccountId!: string;

  @Column({ type: 'text' })
  status!: PaymentAccountStatus;

  @Column({ type: 'text', nullable: true })
  credentialsEncrypted!: string | null;
}
