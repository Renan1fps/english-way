import type { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = ['availability_windows', 'lessons'];

const BASE_COLUMNS = `
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
`;

export class Scheduling1797996000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await this.createAvailabilityWindows(queryRunner);
    await this.createLessons(queryRunner);
    for (const table of TABLES) {
      await queryRunner.query(`
        CREATE TRIGGER ${table}_set_updated_at BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION set_updated_at()
      `);
    }
    await queryRunner.query('ALTER TABLE contracts ADD default_meeting_url text');
    await queryRunner.query(`
      ALTER TABLE credit_entries ADD CONSTRAINT credit_entries_lesson_id_fkey
        FOREIGN KEY (lesson_id) REFERENCES lessons (id)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE credit_entries DROP CONSTRAINT credit_entries_lesson_id_fkey',
    );
    await queryRunner.query('ALTER TABLE contracts DROP COLUMN default_meeting_url');
    await queryRunner.query('DROP TABLE lessons');
    await queryRunner.query('DROP TABLE availability_windows');
  }

  private async createAvailabilityWindows(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE availability_windows (
        ${BASE_COLUMNS},
        teacher_id uuid NOT NULL,
        weekday int NOT NULL,
        start_time time NOT NULL,
        end_time time NOT NULL,
        CONSTRAINT availability_windows_pkey PRIMARY KEY (id),
        CONSTRAINT availability_windows_weekday_check CHECK (weekday BETWEEN 1 AND 7),
        CONSTRAINT availability_windows_times_check CHECK (end_time > start_time),
        CONSTRAINT availability_windows_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX availability_windows_teacher_id_idx ON availability_windows (teacher_id)',
    );
  }

  private async createLessons(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE lessons (
        ${BASE_COLUMNS},
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        contract_id uuid,
        starts_at timestamptz NOT NULL,
        duration_min int NOT NULL,
        status text NOT NULL DEFAULT 'scheduled',
        canceled_by text,
        canceled_at timestamptz,
        cancel_reason text,
        counts_as_given boolean NOT NULL DEFAULT false,
        is_makeup boolean NOT NULL DEFAULT false,
        meeting_url text,
        calendar_event_id text,
        generated_for timestamptz,
        edited_at timestamptz,
        CONSTRAINT lessons_pkey PRIMARY KEY (id),
        CONSTRAINT lessons_contract_id_starts_at_key UNIQUE (contract_id, starts_at),
        CONSTRAINT lessons_contract_id_generated_for_key UNIQUE (contract_id, generated_for),
        CONSTRAINT lessons_status_check
          CHECK (status IN ('scheduled', 'completed', 'canceled', 'no_show')),
        CONSTRAINT lessons_canceled_by_check CHECK (canceled_by IN ('student', 'teacher')),
        CONSTRAINT lessons_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT lessons_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE,
        CONSTRAINT lessons_contract_id_fkey FOREIGN KEY (contract_id)
          REFERENCES contracts (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX lessons_teacher_id_starts_at_idx ON lessons (teacher_id, starts_at)',
    );
    await queryRunner.query(
      'CREATE INDEX lessons_student_id_starts_at_idx ON lessons (student_id, starts_at)',
    );
  }
}
