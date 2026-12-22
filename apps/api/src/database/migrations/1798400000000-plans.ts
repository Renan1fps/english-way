import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Plans1798400000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE teachers
        ADD subscription_plan text,
        ADD CONSTRAINT teachers_subscription_plan_check
          CHECK (subscription_plan IN ('inicio', 'profissional', 'sem_limite'))
    `);
    await queryRunner.query(`
      ALTER TABLE subscriptions ADD gateway_subscription_started_at timestamptz
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE subscriptions DROP gateway_subscription_started_at');
    await queryRunner.query('ALTER TABLE teachers DROP subscription_plan');
  }
}
