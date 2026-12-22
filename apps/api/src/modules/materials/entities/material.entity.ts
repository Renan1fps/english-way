import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';

export const MATERIAL_KINDS = ['file', 'link'] as const;
export const MATERIAL_STATUSES = ['pending', 'ready'] as const;

export type MaterialKind = (typeof MATERIAL_KINDS)[number];
export type MaterialStatus = (typeof MATERIAL_STATUSES)[number];

@Entity('materials')
@Index('materials_storage_key_key', ['storageKey'], {
  unique: true,
  where: '"storage_key" IS NOT NULL',
})
@Check('materials_kind_check', `"kind" IN ('file', 'link')`)
@Check('materials_status_check', `"status" IN ('pending', 'ready')`)
@Check('materials_file_check', `"kind" <> 'file' OR "storage_key" IS NOT NULL`)
@Check('materials_link_check', `"kind" <> 'link' OR ("url" IS NOT NULL AND "url" ~* '^https://')`)
export class Material extends BaseEntity {
  @Index('materials_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'materials_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  /** Null for the teacher's library, which no student sees. */
  @Index('materials_student_id_idx')
  @ForeignKey('Student', { name: 'materials_student_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid', nullable: true })
  studentId!: string | null;

  // By name: the lessons entity belongs to the scheduling module.
  @Index('materials_lesson_id_idx')
  @ForeignKey('Lesson', { name: 'materials_lesson_id_fkey', onDelete: 'SET NULL' })
  @Column({ type: 'uuid', nullable: true })
  lessonId!: string | null;

  @Column({ type: 'text' })
  kind!: MaterialKind;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text', nullable: true })
  storageKey!: string | null;

  @Column({ type: 'text', nullable: true })
  url!: string | null;

  @Column({ type: 'text', nullable: true })
  mime!: string | null;

  @Column({ type: 'int', nullable: true })
  sizeBytes!: number | null;

  @Column({ type: 'text', default: 'ready' })
  status!: MaterialStatus;
}
