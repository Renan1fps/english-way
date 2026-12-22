import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Subscriptions1798249000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE subscriptions (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        teacher_id uuid NOT NULL,
        plan text NOT NULL,
        status text NOT NULL,
        current_period_end timestamptz,
        gateway text,
        gateway_subscription_id text,
        canceled_at timestamptz,
        last_event_at timestamptz,
        CONSTRAINT subscriptions_pkey PRIMARY KEY (id),
        CONSTRAINT subscriptions_teacher_id_key UNIQUE (teacher_id),
        CONSTRAINT subscriptions_status_check
          CHECK (status IN ('trialing', 'active', 'past_due', 'canceled')),
        CONSTRAINT subscriptions_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TRIGGER subscriptions_set_updated_at BEFORE UPDATE ON subscriptions
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE subscriptions');
  }
}
