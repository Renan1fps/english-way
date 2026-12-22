import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock';
import { runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { LessonHistoryService, LessonsService } from '../scheduling';
import type { AttendanceWarning, LessonRecord } from '../scheduling';
import { isLoggable } from './domain/loggable';
import type {
  LessonLogDto,
  SavedLessonLogDto,
  SaveLessonLogDto,
  SaveLogItemDto,
} from './dto/lesson-log.dto';
import { LessonLog } from './entities/lesson-log.entity';
import { LogItem } from './entities/log-item.entity';
import { lessonLogErrors } from './lesson-log.errors';
import { hasEnded } from './student-lessons.service';

function toColumns(input: SaveLessonLogDto) {
  return {
    topic: input.topic ?? null,
    homework: input.homework ?? null,
    homeworkShared: input.homeworkShared ?? true,
    notesPrivate: input.notesPrivate ?? null,
    notesShared: input.notesShared ?? null,
  };
}

function toDto(log: LessonLog, items: LogItem[]): LessonLogDto {
  const { lessonId, topic, homework, homeworkShared, notesPrivate, notesShared, updatedAt } = log;
  return {
    ...{ lessonId, topic, homework, homeworkShared, notesPrivate, notesShared, updatedAt },
    items: items.map(({ id, kind, content, correction, shared }) => ({
      ...{ id, kind, content, correction, shared },
    })),
  };
}

/** The log of a lesson, as its teacher writes and reads it, private fields included. */
@Injectable()
export class LessonLogsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly lessons: LessonsService,
    private readonly history: LessonHistoryService,
    private readonly clock: Clock,
  ) {}

  async get(teacherId: string, lessonId: string): Promise<LessonLogDto> {
    await this.lessons.getForTeacher(teacherId, lessonId);
    const manager = this.dataSource.manager;
    const log = await this.findLog(manager, teacherId, lessonId);
    if (!log) throw lessonLogErrors.noLog();
    const items = await this.items(manager).find(teacherId, {
      where: { lessonLogId: log.id },
      order: { position: 'ASC' },
    });
    return toDto(log, items);
  }

  /**
   * Creates or overwrites the lesson's log, and replaces its items as a set. A scheduled lesson
   * that has ended is completed in the same transaction.
   */
  save(teacherId: string, lessonId: string, input: SaveLessonLogDto): Promise<SavedLessonLogDto> {
    return runInTransaction(this.dataSource, async (manager) => {
      const lesson = await this.history.claim(teacherId, lessonId, manager);
      if (!isLoggable(lesson, this.clock.now())) throw lessonLogErrors.notLoggable();
      const log = await this.saveLog(manager, lesson, input);
      const items = await this.replaceItems(manager, log, input.items);
      return { ...toDto(log, items), warnings: await this.completeIfGiven(lesson, manager) };
    });
  }

  private async completeIfGiven(
    lesson: LessonRecord,
    manager: EntityManager,
  ): Promise<AttendanceWarning[]> {
    if (lesson.status !== 'scheduled' || !hasEnded(lesson, this.clock.now())) return [];
    return (await this.lessons.complete(lesson.teacherId, lesson.id, manager)).warnings;
  }

  private async saveLog(
    manager: EntityManager,
    { id: lessonId, teacherId, studentId }: LessonRecord,
    input: SaveLessonLogDto,
  ): Promise<LessonLog> {
    const logs = this.logs(manager);
    const existing = await this.findLog(manager, teacherId, lessonId);
    const log = { ...existing, ...toColumns(input), lessonId, studentId };
    const { id } = await logs.save(teacherId, manager.create(LessonLog, log));
    return logs.findOneOrFail(teacherId, id);
  }

  private async replaceItems(
    manager: EntityManager,
    { id: lessonLogId, teacherId, studentId }: LessonLog,
    items: SaveLogItemDto[],
  ): Promise<LogItem[]> {
    await manager.getRepository(LogItem).delete({ teacherId, lessonLogId });
    const rows = items.map(({ kind, content, correction, shared }, position) => ({
      ...{ lessonLogId, teacherId, studentId, kind, content, position },
      correction: correction ?? null,
      shared: shared ?? true,
    }));
    return manager.getRepository(LogItem).save(rows);
  }

  private async findLog(manager: EntityManager, teacherId: string, lessonId: string) {
    const [log] = await this.logs(manager).find(teacherId, { where: { lessonId } });
    return log ?? null;
  }

  private logs(manager: EntityManager): TenantRepository<LessonLog> {
    return new TenantRepository(manager.getRepository(LessonLog));
  }

  private items(manager: EntityManager): TenantRepository<LogItem> {
    return new TenantRepository(manager.getRepository(LogItem));
  }
}
