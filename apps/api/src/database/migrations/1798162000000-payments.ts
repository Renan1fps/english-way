import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Payments1798162000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE teacher_payment_accounts (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        teacher_id uuid NOT NULL,
        gateway text NOT NULL,
        external_account_id text NOT NULL,
        status text NOT NULL,
        credentials_encrypted text,
        CONSTRAINT teacher_payment_accounts_pkey PRIMARY KEY (id),
        CONSTRAINT teacher_payment_accounts_teacher_id_gateway_key UNIQUE (teacher_id, gateway),
        CONSTRAINT teacher_payment_accounts_status_check
          CHECK (status IN ('pending', 'active', 'disabled')),
        CONSTRAINT teacher_payment_accounts_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TRIGGER teacher_payment_accounts_set_updated_at
        BEFORE UPDATE ON teacher_payment_accounts
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
    await queryRunner.query(`
      CREATE TABLE payment_events (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        gateway text NOT NULL,
        external_event_id text NOT NULL,
        payload jsonb NOT NULL,
        processed_at timestamptz,
        error text,
        CONSTRAINT payment_events_pkey PRIMARY KEY (id),
        CONSTRAINT payment_events_gateway_external_event_id_key
          UNIQUE (gateway, external_event_id)
      )
    `);
    await queryRunner.query(`
      CREATE TRIGGER payment_events_set_updated_at BEFORE UPDATE ON payment_events
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
    await queryRunner.query('ALTER TABLE charges ADD COLUMN gateway_error text');
    await queryRunner.query(`
      CREATE UNIQUE INDEX charges_gateway_gateway_charge_id_key
        ON charges (gateway, gateway_charge_id) WHERE gateway_charge_id IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX charges_gateway_gateway_charge_id_key');
    await queryRunner.query('ALTER TABLE charges DROP COLUMN gateway_error');
    await queryRunner.query('DROP TABLE payment_events');
    await queryRunner.query('DROP TABLE teacher_payment_accounts');
  }
}
