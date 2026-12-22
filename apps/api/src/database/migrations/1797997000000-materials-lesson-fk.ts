import type { MigrationInterface, QueryRunner } from 'typeorm';

export class MaterialsLessonFk1797997000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // The lesson used to be stored unchecked: drop the links that do not hold.
    await queryRunner.query(`
      UPDATE materials m SET lesson_id = NULL
      WHERE m.lesson_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM lessons l
        WHERE l.id = m.lesson_id
          AND l.teacher_id = m.teacher_id AND l.student_id = m.student_id
      )
    `);
    // A material outlives its lesson, which regeneration may delete.
    await queryRunner.query(`
      ALTER TABLE materials ADD CONSTRAINT materials_lesson_id_fkey
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE SET NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE materials DROP CONSTRAINT materials_lesson_id_fkey');
  }
}
