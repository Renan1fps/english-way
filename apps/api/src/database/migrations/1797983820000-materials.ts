import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Materials1797983820000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE materials (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        teacher_id uuid NOT NULL,
        student_id uuid,
        lesson_id uuid,
        kind text NOT NULL,
        title text NOT NULL,
        storage_key text,
        url text,
        mime text,
        size_bytes int,
        status text NOT NULL DEFAULT 'ready',
        CONSTRAINT materials_pkey PRIMARY KEY (id),
        CONSTRAINT materials_kind_check CHECK (kind IN ('file', 'link')),
        CONSTRAINT materials_status_check CHECK (status IN ('pending', 'ready')),
        CONSTRAINT materials_file_check CHECK (kind <> 'file' OR storage_key IS NOT NULL),
        CONSTRAINT materials_link_check
          CHECK (kind <> 'link' OR (url IS NOT NULL AND url ~* '^https://')),
        CONSTRAINT materials_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT materials_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query('CREATE INDEX materials_teacher_id_idx ON materials (teacher_id)');
    await queryRunner.query('CREATE INDEX materials_student_id_idx ON materials (student_id)');
    await queryRunner.query('CREATE INDEX materials_lesson_id_idx ON materials (lesson_id)');
    await queryRunner.query(`
      CREATE UNIQUE INDEX materials_storage_key_key ON materials (storage_key)
        WHERE storage_key IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE TRIGGER materials_set_updated_at BEFORE UPDATE ON materials
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE materials');
  }
}
