import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { Lesson } from './entities/lesson.entity';
import { toLessonSummary } from './lesson.mapper';
import type { LessonSummary } from './lesson.mapper';
import { lessonsLockKey } from './lessons-lock';

/** A lesson with what tells whether it counted. */
export type LessonRecord = LessonSummary & Pick<Lesson, 'canceledBy' | 'countsAsGiven'>;

function toRecord(lesson: Lesson): LessonRecord {
  const { canceledBy, countsAsGiven } = lesson;
  return { ...toLessonSummary(lesson), canceledBy, countsAsGiven };
}

/** What modules that record or report on lessons need from them. */
@Injectable()
export class LessonHistoryService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  /** Every lesson of the student, oldest first. */
  async listForStudent(teacherId: string, studentId: string): Promise<LessonRecord[]> {
    const lessons = await this.lessons(this.dataSource.manager).find(teacherId, {
      where: { studentId },
      order: { startsAt: 'ASC', id: 'ASC' },
    });
    return lessons.map(toRecord);
  }

  /**
   * For whoever is about to attach data to a lesson. Holds the teacher's lessons lock until `tx`
   * ends and marks the lesson as edited, so that slot changes no longer delete it.
   */
  async claim(teacherId: string, lessonId: string, tx: EntityManager): Promise<LessonRecord> {
    await lockForTransaction(tx, lessonsLockKey(teacherId));
    const lessons = this.lessons(tx);
    const lesson = await lessons.findOneOrFail(teacherId, lessonId);
    if (lesson.editedAt) return toRecord(lesson);
    return toRecord(
      await lessons.save(teacherId, Object.assign(lesson, { editedAt: this.clock.now() })),
    );
  }

  private lessons(manager: EntityManager): TenantRepository<Lesson> {
    return new TenantRepository(manager.getRepository(Lesson));
  }
}
