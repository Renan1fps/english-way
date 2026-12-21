import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1797811200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS citext');
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
    // Later migrations attach it to each table:
    // CREATE TRIGGER <table>_set_updated_at BEFORE UPDATE ON <table>
    //   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP FUNCTION IF EXISTS set_updated_at()');
    await queryRunner.query('DROP EXTENSION IF EXISTS pgcrypto');
    await queryRunner.query('DROP EXTENSION IF EXISTS citext');
  }
}
