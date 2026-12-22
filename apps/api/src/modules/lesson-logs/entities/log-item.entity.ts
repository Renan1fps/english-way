import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { LogItemKind } from '../domain/log-item';
import { LessonLog } from './lesson-log.entity';

@Entity('log_items')
@Index('log_items_student_id_kind_idx', ['studentId', 'kind'])
@Check('log_items_kind_check', `"kind" IN ('vocabulary', 'error', 'topic')`)
export class LogItem extends BaseEntity {
  @Index('log_items_lesson_log_id_idx')
  @ForeignKey(() => LessonLog, { name: 'log_items_lesson_log_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  lessonLogId!: string;

  @Index('log_items_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'log_items_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @ForeignKey('Student', { name: 'log_items_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  @Column({ type: 'text' })
  kind!: LogItemKind;

  @Column({ type: 'text' })
  content!: string;

  @Column({ type: 'text', nullable: true })
  correction!: string | null;

  @Column({ type: 'boolean', default: true })
  shared!: boolean;

  @Column({ type: 'int' })
  position!: number;
}
