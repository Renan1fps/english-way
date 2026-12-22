import { Check, Column, Entity, ForeignKey, Index, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { LessonCanceler, LessonStatus } from '../domain/lesson';

@Entity('lessons')
@Unique('lessons_contract_id_starts_at_key', ['contractId', 'startsAt'])
@Unique('lessons_contract_id_generated_for_key', ['contractId', 'generatedFor'])
@Index('lessons_teacher_id_starts_at_idx', ['teacherId', 'startsAt'])
@Index('lessons_student_id_starts_at_idx', ['studentId', 'startsAt'])
@Check('lessons_status_check', `"status" IN ('scheduled', 'completed', 'canceled', 'no_show')`)
@Check('lessons_canceled_by_check', `"canceled_by" IN ('student', 'teacher')`)
export class Lesson extends BaseEntity {
  @ForeignKey('Teacher', { name: 'lessons_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @ForeignKey('Student', { name: 'lessons_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  @ForeignKey('Contract', { name: 'lessons_contract_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid', nullable: true })
  contractId!: string | null;

  @Column({ type: 'timestamptz' })
  startsAt!: Date;

  @Column({ type: 'int' })
  durationMin!: number;

  @Column({ type: 'text', default: 'scheduled' })
  status!: LessonStatus;

  @Column({ type: 'text', nullable: true })
  canceledBy!: LessonCanceler | null;

  @Column({ type: 'timestamptz', nullable: true })
  canceledAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  cancelReason!: string | null;

  @Column({ type: 'boolean', default: false })
  countsAsGiven!: boolean;

  @Column({ type: 'boolean', default: false })
  isMakeup!: boolean;

  @Column({ type: 'text', nullable: true })
  meetingUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  calendarEventId!: string | null;

  /** The weekly slot occurrence this lesson was generated from, which is not generated again. */
  @Column({ type: 'timestamptz', nullable: true })
  generatedFor!: Date | null;

  /** When the teacher changed it, after which contract changes leave it alone. */
  @Column({ type: 'timestamptz', nullable: true })
  editedAt!: Date | null;
}
