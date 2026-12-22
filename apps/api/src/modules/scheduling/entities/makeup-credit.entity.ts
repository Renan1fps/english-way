import { Check, Column, Entity, ForeignKey, Index, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';

export const MAKEUP_GRANTS = ['policy', 'teacher_cancel', 'manual'] as const;

export type MakeupGrant = (typeof MAKEUP_GRANTS)[number];

/** The right to book one lesson. It is open while unused and not expired. */
@Entity('makeup_credits')
@Unique('makeup_credits_source_lesson_id_key', ['sourceLessonId'])
@Unique('makeup_credits_used_by_lesson_id_key', ['usedByLessonId'])
@Index('makeup_credits_student_id_month_key_idx', ['studentId', 'monthKey'])
@Check('makeup_credits_granted_by_check', `"granted_by" IN ('policy', 'teacher_cancel', 'manual')`)
export class MakeupCredit extends BaseEntity {
  @Index('makeup_credits_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'makeup_credits_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @ForeignKey('Student', { name: 'makeup_credits_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  /** The canceled lesson, at most one credit each. Null for a manual grant. */
  @ForeignKey('Lesson', { name: 'makeup_credits_source_lesson_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid', nullable: true })
  sourceLessonId!: string | null;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @ForeignKey('Lesson', { name: 'makeup_credits_used_by_lesson_id_fkey', onDelete: 'SET NULL' })
  @Column({ type: 'uuid', nullable: true })
  usedByLessonId!: string | null;

  /** `YYYY-MM` of the source lesson in the teacher's timezone, for the monthly allowance. */
  @Column({ type: 'text' })
  monthKey!: string;

  @Column({ type: 'text' })
  grantedBy!: MakeupGrant;
}
