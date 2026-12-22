import { Column, Entity, ForeignKey, Index, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';

@Entity('lesson_logs')
@Unique('lesson_logs_lesson_id_key', ['lessonId'])
export class LessonLog extends BaseEntity {
  /** A lesson that is deleted, which only a new pause does to a logged one, takes its log. */
  @ForeignKey('Lesson', { name: 'lesson_logs_lesson_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  lessonId!: string;

  @Index('lesson_logs_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'lesson_logs_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('lesson_logs_student_id_idx')
  @ForeignKey('Student', { name: 'lesson_logs_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  @Column({ type: 'text', nullable: true })
  topic!: string | null;

  @Column({ type: 'text', nullable: true })
  homework!: string | null;

  @Column({ type: 'boolean', default: true })
  homeworkShared!: boolean;

  @Column({ type: 'text', nullable: true })
  notesPrivate!: string | null;

  @Column({ type: 'text', nullable: true })
  notesShared!: string | null;
}
