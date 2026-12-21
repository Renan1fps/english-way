import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Keys claimed by `runIdempotent`. pg-boss creates and migrates its own schema. */
export class JobRuns1797895800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE job_runs (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        key text NOT NULL,
        job text,
        started_at timestamptz NOT NULL,
        finished_at timestamptz,
        result jsonb,
        CONSTRAINT "PK_4d0012c04fcfc287550b76be7e9" PRIMARY KEY (id),
        CONSTRAINT "UQ_f7300aa14d63a296dce091a6b21" UNIQUE (key)
      )
    `);
    await queryRunner.query(`
      CREATE TRIGGER job_runs_set_updated_at BEFORE UPDATE ON job_runs
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE job_runs');
  }
}
