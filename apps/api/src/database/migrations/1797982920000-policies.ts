import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Policies1797982920000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE policies (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        teacher_id uuid NOT NULL,
        student_id uuid,
        cancellation_notice_hours int,
        late_cancel_counts_as_given boolean,
        makeups_per_month int,
        makeup_expiry_days int,
        pack_credit_expiry_days int,
        pack_credit_expiry_set boolean NOT NULL DEFAULT false,
        CONSTRAINT policies_pkey PRIMARY KEY (id),
        CONSTRAINT policies_teacher_id_student_id_key
          UNIQUE NULLS NOT DISTINCT (teacher_id, student_id),
        CONSTRAINT policies_default_complete_check CHECK (
          student_id IS NOT NULL OR (
            cancellation_notice_hours IS NOT NULL
            AND late_cancel_counts_as_given IS NOT NULL
            AND makeups_per_month IS NOT NULL
            AND makeup_expiry_days IS NOT NULL
          )
        ),
        CONSTRAINT policies_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT policies_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query('CREATE INDEX policies_teacher_id_idx ON policies (teacher_id)');
    await queryRunner.query('CREATE INDEX policies_student_id_idx ON policies (student_id)');
    await queryRunner.query(`
      CREATE TRIGGER policies_set_updated_at BEFORE UPDATE ON policies
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE policies');
  }
}
