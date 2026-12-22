import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantRepository } from '../../common/tenant';
import { LessonHistoryService } from '../scheduling';
import type { LessonRecord } from '../scheduling';
import type { DatedItem } from './domain/vocabulary';
import { LessonLog } from './entities/lesson-log.entity';
import { LogItem } from './entities/log-item.entity';

export type StudentRef = { teacherId: string; studentId: string };

export type LoggedLesson = { lesson: LessonRecord; log: LessonLog | null; items: LogItem[] };

export type DatedLogItem = DatedItem & LogItem & { lessonId: string };

/** A student's lessons with their logs, the source of every read model. */
@Injectable()
export class StudentRecordService {
  private readonly logs: TenantRepository<LessonLog>;
  private readonly items: TenantRepository<LogItem>;

  constructor(
    @InjectRepository(LessonLog) logs: Repository<LessonLog>,
    @InjectRepository(LogItem) items: Repository<LogItem>,
    private readonly history: LessonHistoryService,
  ) {
    this.logs = new TenantRepository(logs);
    this.items = new TenantRepository(items);
  }

  /** Oldest lesson first. */
  async load({ teacherId, studentId }: StudentRef): Promise<LoggedLesson[]> {
    const lessons = await this.history.listForStudent(teacherId, studentId);
    const logs = await this.logs.find(teacherId, { where: { studentId } });
    const items = await this.items.find(teacherId, {
      where: { studentId },
      order: { position: 'ASC' },
    });
    const logOf = new Map(logs.map((log) => [log.lessonId, log]));
    const itemsOf = new Map<string, LogItem[]>(logs.map((log) => [log.id, []]));
    for (const item of items) itemsOf.get(item.lessonLogId)!.push(item);
    return lessons.map((lesson) => {
      const log = logOf.get(lesson.id) ?? null;
      return { lesson, log, items: (log && itemsOf.get(log.id)) || [] };
    });
  }
}

/** The items of every log, each with the date of its lesson. */
export function datedItems(record: LoggedLesson[]): DatedLogItem[] {
  return record.flatMap(({ lesson, items }) =>
    items.map((item) => ({ ...item, lessonId: lesson.id, lessonStartsAt: lesson.startsAt })),
  );
}
