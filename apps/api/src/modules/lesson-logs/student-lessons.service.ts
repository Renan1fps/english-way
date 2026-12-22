import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock';
import type { LessonRecord } from '../scheduling';
import { normalizeContent } from './domain/log-item';
import { paginate } from './domain/page';
import { toSharedLog } from './domain/sharing';
import { dedupeVocabulary } from './domain/vocabulary';
import type { StudentLessonsQueryDto, VocabularyQueryDto } from './dto/page-query.dto';
import type {
  HomeworkDto,
  StudentLessonDetailDto,
  StudentLessonDto,
  StudentLessonsDto,
  VocabularyDto,
} from './dto/student-area.dto';
import { lessonLogErrors } from './lesson-log.errors';
import { readCursor } from './read-cursor';
import { datedItems, StudentRecordService } from './student-record.service';
import type { StudentRef } from './student-record.service';

const LESSONS_PAGE_SIZE = 20;
const VOCABULARY_PAGE_SIZE = 50;
const MINUTE_MS = 60_000;

export function toStudentLesson(lesson: LessonRecord): StudentLessonDto {
  const { id, startsAt, durationMin, status, isMakeup, meetingUrl } = lesson;
  return { id, startsAt, durationMin, status, isMakeup, meetingUrl };
}

/** A lesson stays upcoming until it ends. */
export function hasEnded({ startsAt, durationMin }: LessonRecord, now: Date): boolean {
  return startsAt.getTime() + durationMin * MINUTE_MS <= now.getTime();
}

/** A student's own lessons, vocabulary and homework: only what was shared. */
@Injectable()
export class StudentLessonsService {
  constructor(
    private readonly records: StudentRecordService,
    private readonly clock: Clock,
  ) {}

  async list(
    ref: StudentRef,
    { scope, cursor }: StudentLessonsQueryDto,
  ): Promise<StudentLessonsDto> {
    const now = this.clock.now();
    const isPast = scope === 'past';
    const lessons = (await this.records.load(ref))
      .map(({ lesson }) => lesson)
      .filter((lesson) => hasEnded(lesson, now) === isPast);
    const page = paginate(isPast ? lessons.reverse() : lessons, {
      cursor: readCursor(cursor),
      limit: LESSONS_PAGE_SIZE,
      order: isPast ? 'desc' : 'asc',
      positionOf: ({ startsAt, id }) => ({ at: startsAt, id }),
    });
    return { items: page.items.map(toStudentLesson), nextCursor: page.nextCursor };
  }

  async get(ref: StudentRef, lessonId: string): Promise<StudentLessonDetailDto> {
    const found = (await this.records.load(ref)).find(({ lesson }) => lesson.id === lessonId);
    if (!found) throw lessonLogErrors.lessonNotFound();
    const { lesson, log, items } = found;
    return { ...toStudentLesson(lesson), log: log && toSharedLog(log, items) };
  }

  async vocabulary(ref: StudentRef, { q, cursor }: VocabularyQueryDto): Promise<VocabularyDto> {
    const term = normalizeContent(q ?? '');
    // Searched after deduplication, so that a search never brings back an older wording.
    const words = (await this.sharedVocabulary(ref)).filter(({ content, correction }) =>
      [content, correction ?? ''].some((text) => normalizeContent(text).includes(term)),
    );
    const page = paginate(words, {
      cursor: readCursor(cursor),
      limit: VOCABULARY_PAGE_SIZE,
      order: 'desc',
      positionOf: ({ lessonStartsAt, id }) => ({ at: lessonStartsAt, id }),
    });
    return {
      items: page.items.map(({ id, content, correction, lessonId, lessonStartsAt }) => ({
        ...{ id, content, correction, lessonId, lessonStartsAt },
      })),
      nextCursor: page.nextCursor,
    };
  }

  /** The shared words, one of each, newest first. */
  async sharedVocabulary(ref: StudentRef) {
    const items = datedItems(await this.records.load(ref));
    return dedupeVocabulary(items.filter(({ kind, shared }) => kind === 'vocabulary' && shared));
  }

  /** Latest lesson first. */
  async homework(ref: StudentRef): Promise<HomeworkDto[]> {
    const record = (await this.records.load(ref)).reverse();
    return record.flatMap(({ lesson, log }) => {
      const homework = log && toSharedLog(log, []).homework;
      return homework ? [{ lessonId: lesson.id, lessonStartsAt: lesson.startsAt, homework }] : [];
    });
  }
}
