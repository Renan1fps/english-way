import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE_COLUMNS = `
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()`;

async function addUpdatedAtTrigger(queryRunner: QueryRunner, table: string): Promise<void> {
  await queryRunner.query(`
    CREATE TRIGGER ${table}_set_updated_at BEFORE UPDATE ON ${table}
      FOR EACH ROW EXECUTE FUNCTION set_updated_at()
  `);
}

export class LaunchHardening1798300000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE daily_metrics (
        ${BASE_COLUMNS},
        day date NOT NULL,
        weekly_active_teachers int NOT NULL,
        paying_teachers int NOT NULL,
        monthly_active_students int NOT NULL,
        students_with_account int NOT NULL,
        completed_lessons int NOT NULL,
        logged_lessons int NOT NULL,
        log_ratio double precision,
        median_minutes_to_log double precision,
        paid_charges int NOT NULL,
        platform_paid_charges int NOT NULL,
        platform_paid_share double precision,
        ended_trials int NOT NULL,
        converted_trials int NOT NULL,
        trial_conversion double precision,
        CONSTRAINT daily_metrics_pkey PRIMARY KEY (id),
        CONSTRAINT daily_metrics_day_key UNIQUE (day)
      )
    `);
    await addUpdatedAtTrigger(queryRunner, 'daily_metrics');
    await queryRunner.query(`
      CREATE TABLE retained_charges (
        ${BASE_COLUMNS},
        kind text NOT NULL,
        amount_cents int NOT NULL,
        due_on date NOT NULL,
        paid_at timestamptz,
        paid_via text,
        purge_after date NOT NULL,
        CONSTRAINT retained_charges_pkey PRIMARY KEY (id),
        CONSTRAINT retained_charges_amount_cents_check CHECK (amount_cents > 0)
      )
    `);
    await queryRunner.query(
      'CREATE INDEX retained_charges_purge_after_idx ON retained_charges (purge_after)',
    );
    await addUpdatedAtTrigger(queryRunner, 'retained_charges');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE retained_charges');
    await queryRunner.query('DROP TABLE daily_metrics');
  }
}
