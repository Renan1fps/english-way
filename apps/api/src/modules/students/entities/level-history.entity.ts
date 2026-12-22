import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import { Student } from './student.entity';
import type { CefrLevel } from './student.entity';

@Entity('level_history')
@Check('level_history_cefr_level_check', `"cefr_level" IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')`)
export class LevelHistory extends BaseEntity {
  @Index('level_history_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'level_history_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('level_history_student_id_idx')
  @ForeignKey(() => Student, { name: 'level_history_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  studentId!: string;

  @Column({ type: 'text' })
  cefrLevel!: CefrLevel;

  @Column({ type: 'date' })
  assessedOn!: string;

  @Column({ type: 'text', nullable: true })
  note!: string | null;
}
