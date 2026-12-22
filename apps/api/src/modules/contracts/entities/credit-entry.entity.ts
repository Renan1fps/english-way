import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { CreditReason } from '../domain/credits';
import { Contract } from './contract.entity';

/** Append-only: balances are derived from the entries, which are never updated or deleted. */
@Entity('credit_entries')
@Index('credit_entries_lesson_id_reason_key', ['lessonId', 'reason'], {
  unique: true,
  where: '"lesson_id" IS NOT NULL',
})
@Index('credit_entries_expired_source_key', ['sourceEntryId'], {
  unique: true,
  where: `"reason" = 'expired'`,
})
@Check('credit_entries_reason_check', `"reason" IN ('purchase', 'consumed', 'refunded', 'expired')`)
export class CreditEntry extends BaseEntity {
  @Index('credit_entries_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'credit_entries_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('credit_entries_student_id_idx')
  @ForeignKey('Student', { name: 'credit_entries_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  @ForeignKey(() => Contract, { name: 'credit_entries_contract_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  contractId!: string;

  @Column({ type: 'int' })
  delta!: number;

  @Column({ type: 'text' })
  reason!: CreditReason;

  // By name: the lessons entity belongs to the scheduling module.
  @ForeignKey('Lesson', { name: 'credit_entries_lesson_id_fkey' })
  @Column({ type: 'uuid', nullable: true })
  lessonId!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Index('credit_entries_source_entry_id_idx')
  @ForeignKey(() => CreditEntry, {
    name: 'credit_entries_source_entry_id_fkey',
    onDelete: 'CASCADE',
  })
  @Column({ type: 'uuid', nullable: true })
  sourceEntryId!: string | null;
}
