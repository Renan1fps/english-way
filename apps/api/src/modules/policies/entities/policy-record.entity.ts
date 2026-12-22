import { Check, Column, Entity, ForeignKey, Index, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';

/** The teacher's default policy (`studentId` null) or a student's override of it. */
@Entity('policies')
// The migration declares it NULLS NOT DISTINCT, so that a teacher has a single default row.
@Unique('policies_teacher_id_student_id_key', ['teacherId', 'studentId'])
@Check(
  'policies_default_complete_check',
  `"student_id" IS NOT NULL OR ("cancellation_notice_hours" IS NOT NULL ` +
    `AND "late_cancel_counts_as_given" IS NOT NULL AND "makeups_per_month" IS NOT NULL ` +
    `AND "makeup_expiry_days" IS NOT NULL)`,
)
export class PolicyRecord extends BaseEntity {
  @Index('policies_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'policies_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('policies_student_id_idx')
  @ForeignKey('Student', { name: 'policies_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid', nullable: true })
  studentId!: string | null;

  @Column({ type: 'int', nullable: true })
  cancellationNoticeHours!: number | null;

  @Column({ type: 'boolean', nullable: true })
  lateCancelCountsAsGiven!: boolean | null;

  @Column({ type: 'int', nullable: true })
  makeupsPerMonth!: number | null;

  @Column({ type: 'int', nullable: true })
  makeupExpiryDays!: number | null;

  @Column({ type: 'int', nullable: true })
  packCreditExpiryDays!: number | null;

  /** Tells "pack credits never expire" (true and a null value) from "not overridden". */
  @Column({ type: 'boolean', default: false })
  packCreditExpirySet!: boolean;
}
