import type { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = ['lesson_logs', 'log_items'];

const BASE_COLUMNS = `
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
`;

export class LessonLogs1797999500000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await this.createLessonLogs(queryRunner);
    await this.createLogItems(queryRunner);
    for (const table of TABLES) {
      await queryRunner.query(`
        CREATE TRIGGER ${table}_set_updated_at BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION set_updated_at()
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE log_items');
    await queryRunner.query('DROP TABLE lesson_logs');
  }

  private async createLessonLogs(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE lesson_logs (
        ${BASE_COLUMNS},
        lesson_id uuid NOT NULL,
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        topic text,
        homework text,
        homework_shared boolean NOT NULL DEFAULT true,
        notes_private text,
        notes_shared text,
        CONSTRAINT lesson_logs_pkey PRIMARY KEY (id),
        CONSTRAINT lesson_logs_lesson_id_key UNIQUE (lesson_id),
        CONSTRAINT lesson_logs_lesson_id_fkey FOREIGN KEY (lesson_id)
          REFERENCES lessons (id) ON DELETE CASCADE,
        CONSTRAINT lesson_logs_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT lesson_logs_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query('CREATE INDEX lesson_logs_teacher_id_idx ON lesson_logs (teacher_id)');
    await queryRunner.query('CREATE INDEX lesson_logs_student_id_idx ON lesson_logs (student_id)');
  }

  private async createLogItems(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE log_items (
        ${BASE_COLUMNS},
        lesson_log_id uuid NOT NULL,
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        kind text NOT NULL,
        content text NOT NULL,
        correction text,
        shared boolean NOT NULL DEFAULT true,
        position int NOT NULL,
        CONSTRAINT log_items_pkey PRIMARY KEY (id),
        CONSTRAINT log_items_kind_check CHECK (kind IN ('vocabulary', 'error', 'topic')),
        CONSTRAINT log_items_lesson_log_id_fkey FOREIGN KEY (lesson_log_id)
          REFERENCES lesson_logs (id) ON DELETE CASCADE,
        CONSTRAINT log_items_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT log_items_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX log_items_lesson_log_id_idx ON log_items (lesson_log_id)',
    );
    await queryRunner.query('CREATE INDEX log_items_teacher_id_idx ON log_items (teacher_id)');
    await queryRunner.query(
      'CREATE INDEX log_items_student_id_kind_idx ON log_items (student_id, kind)',
    );
  }
}
