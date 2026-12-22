import type { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeupCredits1798070000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE makeup_credits (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        source_lesson_id uuid,
        expires_at timestamptz NOT NULL,
        used_by_lesson_id uuid,
        month_key text NOT NULL,
        granted_by text NOT NULL,
        CONSTRAINT makeup_credits_pkey PRIMARY KEY (id),
        CONSTRAINT makeup_credits_source_lesson_id_key UNIQUE (source_lesson_id),
        CONSTRAINT makeup_credits_used_by_lesson_id_key UNIQUE (used_by_lesson_id),
        CONSTRAINT makeup_credits_granted_by_check
          CHECK (granted_by IN ('policy', 'teacher_cancel', 'manual')),
        CONSTRAINT makeup_credits_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT makeup_credits_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE,
        CONSTRAINT makeup_credits_source_lesson_id_fkey FOREIGN KEY (source_lesson_id)
          REFERENCES lessons (id) ON DELETE CASCADE,
        CONSTRAINT makeup_credits_used_by_lesson_id_fkey FOREIGN KEY (used_by_lesson_id)
          REFERENCES lessons (id) ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX makeup_credits_teacher_id_idx ON makeup_credits (teacher_id)',
    );
    await queryRunner.query(
      'CREATE INDEX makeup_credits_student_id_month_key_idx ON makeup_credits (student_id, month_key)',
    );
    await queryRunner.query(`
      CREATE TRIGGER makeup_credits_set_updated_at BEFORE UPDATE ON makeup_credits
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE makeup_credits');
  }
}
