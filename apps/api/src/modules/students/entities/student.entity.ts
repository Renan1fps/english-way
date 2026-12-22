import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import { CEFR_LEVELS } from '../domain/cefr';
import type { CefrLevel } from '../domain/cefr';

export { CEFR_LEVELS };
export type { CefrLevel };
export const STUDENT_STATUSES = ['active', 'paused', 'archived'] as const;

export type StudentStatus = (typeof STUDENT_STATUSES)[number];

@Entity('students')
@Index('students_teacher_id_email_key', ['teacherId', 'email'], {
  unique: true,
  where: '"email" IS NOT NULL',
})
@Index('students_teacher_id_user_id_key', ['teacherId', 'userId'], {
  unique: true,
  where: '"user_id" IS NOT NULL',
})
@Check('students_cefr_level_check', `"cefr_level" IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')`)
@Check('students_status_check', `"status" IN ('active', 'paused', 'archived')`)
export class Student extends BaseEntity {
  @Index('students_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'students_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('students_user_id_idx')
  @ForeignKey('User', { name: 'students_user_id_fkey', onDelete: 'SET NULL' })
  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'citext', nullable: true })
  email!: string | null;

  @Column({ type: 'text', nullable: true })
  phone!: string | null;

  @Column({ type: 'text', nullable: true })
  taxIdEncrypted!: string | null;

  @Column({ type: 'text', nullable: true })
  cefrLevel!: CefrLevel | null;

  @Column({ type: 'text', nullable: true })
  goals!: string | null;

  @Column({ type: 'text', default: 'active' })
  status!: StudentStatus;
}
