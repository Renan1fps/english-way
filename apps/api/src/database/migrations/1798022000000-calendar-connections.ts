import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CalendarConnections1798022000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE calendar_connections (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        teacher_id uuid NOT NULL,
        refresh_token_encrypted text NOT NULL,
        calendar_id text NOT NULL DEFAULT 'primary',
        status text NOT NULL DEFAULT 'active',
        create_meet_links boolean NOT NULL DEFAULT false,
        last_error text,
        CONSTRAINT calendar_connections_pkey PRIMARY KEY (id),
        CONSTRAINT calendar_connections_teacher_id_key UNIQUE (teacher_id),
        CONSTRAINT calendar_connections_status_check CHECK (status IN ('active', 'broken')),
        CONSTRAINT calendar_connections_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TRIGGER calendar_connections_set_updated_at BEFORE UPDATE ON calendar_connections
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE calendar_connections');
  }
}
