import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Charges1798002000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE charges (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        contract_id uuid,
        amount_cents int NOT NULL,
        due_on date NOT NULL,
        period_start date,
        period_end date,
        description text NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        collection_mode text NOT NULL,
        paid_at timestamptz,
        paid_via text,
        gateway text,
        gateway_charge_id text,
        payment_url text,
        pix_copy_paste text,
        kind text NOT NULL,
        CONSTRAINT charges_pkey PRIMARY KEY (id),
        CONSTRAINT charges_contract_id_period_start_key UNIQUE (contract_id, period_start),
        CONSTRAINT charges_amount_cents_check CHECK (amount_cents > 0),
        CONSTRAINT charges_status_check
          CHECK (status IN ('pending', 'paid', 'overdue', 'canceled')),
        CONSTRAINT charges_collection_mode_check
          CHECK (collection_mode IN ('platform', 'offline')),
        CONSTRAINT charges_paid_via_check CHECK (paid_via IN ('platform', 'offline')),
        CONSTRAINT charges_kind_check
          CHECK (kind IN ('monthly', 'pack', 'per_lesson', 'one_off')),
        CONSTRAINT charges_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT charges_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE,
        CONSTRAINT charges_contract_id_fkey FOREIGN KEY (contract_id)
          REFERENCES contracts (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX charges_teacher_id_status_due_on_idx ON charges (teacher_id, status, due_on)',
    );
    await queryRunner.query('CREATE INDEX charges_student_id_idx ON charges (student_id)');
    await queryRunner.query(`
      CREATE TRIGGER charges_set_updated_at BEFORE UPDATE ON charges
        FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE charges');
  }
}
