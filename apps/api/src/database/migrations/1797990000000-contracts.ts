import type { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = ['contracts', 'contract_pauses', 'credit_entries'];

const BASE_COLUMNS = `
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
`;

export class Contracts1797990000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await this.createContracts(queryRunner);
    await this.createContractPauses(queryRunner);
    await this.createCreditEntries(queryRunner);
    for (const table of TABLES) {
      await queryRunner.query(`
        CREATE TRIGGER ${table}_set_updated_at BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION set_updated_at()
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE credit_entries');
    await queryRunner.query('DROP TABLE contract_pauses');
    await queryRunner.query('DROP TABLE contracts');
  }

  private async createContracts(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE contracts (
        ${BASE_COLUMNS},
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        type text NOT NULL,
        price_cents int NOT NULL,
        lessons_per_pack int,
        slots jsonb,
        billing_day int,
        collection_mode text NOT NULL DEFAULT 'offline',
        starts_on date NOT NULL,
        ends_on date,
        status text NOT NULL DEFAULT 'active',
        CONSTRAINT contracts_pkey PRIMARY KEY (id),
        CONSTRAINT contracts_type_check CHECK (type IN ('per_lesson', 'pack', 'monthly')),
        CONSTRAINT contracts_price_cents_check CHECK (price_cents >= 0),
        CONSTRAINT contracts_billing_day_check CHECK (billing_day BETWEEN 1 AND 28),
        CONSTRAINT contracts_collection_mode_check
          CHECK (collection_mode IN ('platform', 'offline')),
        CONSTRAINT contracts_status_check CHECK (status IN ('active', 'ended', 'canceled')),
        CONSTRAINT contracts_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT contracts_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query('CREATE INDEX contracts_teacher_id_idx ON contracts (teacher_id)');
    await queryRunner.query('CREATE INDEX contracts_student_id_idx ON contracts (student_id)');
    await queryRunner.query(`
      CREATE UNIQUE INDEX contracts_student_id_active_monthly_key ON contracts (student_id)
        WHERE type = 'monthly' AND status = 'active'
    `);
  }

  private async createContractPauses(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE contract_pauses (
        ${BASE_COLUMNS},
        teacher_id uuid NOT NULL,
        contract_id uuid NOT NULL,
        from_date date NOT NULL,
        until_date date NOT NULL,
        CONSTRAINT contract_pauses_pkey PRIMARY KEY (id),
        CONSTRAINT contract_pauses_dates_check CHECK (until_date >= from_date),
        CONSTRAINT contract_pauses_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT contract_pauses_contract_id_fkey FOREIGN KEY (contract_id)
          REFERENCES contracts (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX contract_pauses_teacher_id_idx ON contract_pauses (teacher_id)',
    );
    await queryRunner.query(
      'CREATE INDEX contract_pauses_contract_id_idx ON contract_pauses (contract_id)',
    );
  }

  private async createCreditEntries(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE credit_entries (
        ${BASE_COLUMNS},
        teacher_id uuid NOT NULL,
        student_id uuid NOT NULL,
        contract_id uuid NOT NULL,
        delta int NOT NULL,
        reason text NOT NULL,
        lesson_id uuid,
        expires_at timestamptz,
        source_entry_id uuid,
        CONSTRAINT credit_entries_pkey PRIMARY KEY (id),
        CONSTRAINT credit_entries_reason_check
          CHECK (reason IN ('purchase', 'consumed', 'refunded', 'expired')),
        CONSTRAINT credit_entries_teacher_id_fkey FOREIGN KEY (teacher_id)
          REFERENCES teachers (id) ON DELETE CASCADE,
        CONSTRAINT credit_entries_student_id_fkey FOREIGN KEY (student_id)
          REFERENCES students (id) ON DELETE CASCADE,
        CONSTRAINT credit_entries_contract_id_fkey FOREIGN KEY (contract_id)
          REFERENCES contracts (id) ON DELETE CASCADE,
        CONSTRAINT credit_entries_source_entry_id_fkey FOREIGN KEY (source_entry_id)
          REFERENCES credit_entries (id) ON DELETE CASCADE
      )
    `);
    await this.createCreditIndexes(queryRunner);
  }

  private async createCreditIndexes(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE INDEX credit_entries_teacher_id_idx ON credit_entries (teacher_id)',
    );
    await queryRunner.query(
      'CREATE INDEX credit_entries_student_id_idx ON credit_entries (student_id)',
    );
    await queryRunner.query(
      'CREATE INDEX credit_entries_source_entry_id_idx ON credit_entries (source_entry_id)',
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX credit_entries_lesson_id_reason_key ON credit_entries (lesson_id, reason)
        WHERE lesson_id IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX credit_entries_expired_source_key ON credit_entries (source_entry_id)
        WHERE reason = 'expired'
    `);
  }
}
