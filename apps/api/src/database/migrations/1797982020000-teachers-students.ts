import type { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = ['teachers', 'students', 'level_history'];

const BASE_COLUMNS = `
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
`;

const CEFR_LEVELS = `'A1', 'A2', 'B1', 'B2', 'C1', 'C2'`;

export class TeachersStudents1797982020000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await this.createTeachers(queryRunner);
    await this.createStudents(queryRunner);
    await this.createLevelHistory(queryRunner);
    await queryRunner.query(`
      ALTER TABLE auth_tokens ADD CONSTRAINT auth_tokens_student_id_fkey
        FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
    `);
    for (const table of TABLES) {
      await queryRunner.query(`
        CREATE TRIGGER ${table}_set_updated_at BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION set_updated_at()
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE auth_tokens DROP CONSTRAINT auth_tokens_student_id_fkey');
    await queryRunner.query('DROP TABLE level_history');
    await queryRunner.query('DROP TABLE students');
    await queryRunner.query('DROP TABLE teachers');
  }

  private async createTeachers(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE teachers (
        ${BASE_COLUMNS},
        user_id uuid NOT NULL,
        display_name text NOT NULL,
        phone text,
        timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
        subscription_status text NOT NULL DEFAULT 'trialing',
        trial_ends_at timestamptz NOT NULL,
        platform_payments_enabled boolean NOT NULL DEFAULT false,
        CONSTRAINT teachers_pkey PRIMARY KEY (id),
        CONSTRAINT teachers_user_id_key UNIQUE (user_id),
        CONSTRAINT teachers_subscription_status_check
          CHECK (subscription_status IN ('trialing', 'active', 'past_due', 'canceled')),
        CONSTRAINT teachers_user_id_fkey FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE CASCADE
      )
    `);
  }

  private async createStudents(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE students (
        ${BASE_COLUMNS},
        teacher_id uuid NOT NULL,
        user_id uuid,
        name text NOT NULL,
        email citext,
        phone text,
        tax_id_encrypted text,
        cefr_level text,
        goals text,
        status text NOT NULL DEFAULT 'active',
        CONSTRAINT students_pkey PRIMARY KEY (id),
        CONSTRAINT students_cefr_level_check CHECK (cefr_level IN (${CEFR_LEVELS})),
        CONSTRAINT students_status_check CHECK (status IN ('active', 'paused', 'archived')),
        CONSTRAINT students_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT students_user_id_fkey FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE SET NULL
      )
    `);
    await queryRunner.query('CREATE INDEX students_teacher_id_idx ON students (teacher_id)');
    await queryRunner.query('CREATE INDEX students_user_id_idx ON students (user_id)');
    await queryRunner.query(`
      CREATE UNIQUE INDEX students_teacher_id_email_key ON students (teacher_id, email)
        WHERE email IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX students_teacher_id_user_id_key ON students (teacher_id, user_id)
        WHERE user_id IS NOT NULL
    `);
  }

  private async createLevelHistory(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE level_history (
        ${BASE_COLUMNS},
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        cefr_level text NOT NULL,
        assessed_on date NOT NULL,
        note text,
        CONSTRAINT level_history_pkey PRIMARY KEY (id),
        CONSTRAINT level_history_cefr_level_check CHECK (cefr_level IN (${CEFR_LEVELS})),
        CONSTRAINT level_history_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT level_history_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX level_history_teacher_id_idx ON level_history (teacher_id)',
    );
    await queryRunner.query(
      'CREATE INDEX level_history_student_id_idx ON level_history (student_id)',
    );
  }
}
