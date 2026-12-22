import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { CollectionMode, ContractStatus, ContractType } from '../domain/contract-terms';
import type { WeeklySlot } from '../domain/slots';

@Entity('contracts')
@Index('contracts_student_id_active_monthly_key', ['studentId'], {
  unique: true,
  where: `"type" = 'monthly' AND "status" = 'active'`,
})
@Check('contracts_type_check', `"type" IN ('per_lesson', 'pack', 'monthly')`)
@Check('contracts_price_cents_check', `"price_cents" >= 0`)
@Check('contracts_billing_day_check', `"billing_day" BETWEEN 1 AND 28`)
@Check('contracts_collection_mode_check', `"collection_mode" IN ('platform', 'offline')`)
@Check('contracts_status_check', `"status" IN ('active', 'ended', 'canceled')`)
export class Contract extends BaseEntity {
  @Index('contracts_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'contracts_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('contracts_student_id_idx')
  @ForeignKey('Student', { name: 'contracts_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  @Column({ type: 'text' })
  type!: ContractType;

  @Column({ type: 'int' })
  priceCents!: number;

  @Column({ type: 'int', nullable: true })
  lessonsPerPack!: number | null;

  @Column({ type: 'jsonb', nullable: true })
  slots!: WeeklySlot[] | null;

  @Column({ type: 'int', nullable: true })
  billingDay!: number | null;

  @Column({ type: 'text', default: 'offline' })
  collectionMode!: CollectionMode;

  @Column({ type: 'date' })
  startsOn!: string;

  @Column({ type: 'date', nullable: true })
  endsOn!: string | null;

  @Column({ type: 'text', default: 'active' })
  status!: ContractStatus;

  /** The meeting link given to the lessons generated from this contract. */
  @Column({ type: 'text', nullable: true })
  defaultMeetingUrl!: string | null;
}
