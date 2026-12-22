import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { ContractsService } from '../contracts';
import { StudentsService } from '../students';
import { attendanceRate, inAttendanceWindow } from './domain/attendance';
import { topErrors } from './domain/errors';
import { paginate } from './domain/page';
import { dedupeVocabulary } from './domain/vocabulary';
import type { StudentSummaryDto, TimelineDto, TimelineEntryDto } from './dto/teacher-progress.dto';
import { readCursor } from './read-cursor';
import { datedItems, StudentRecordService } from './student-record.service';
import type { LoggedLesson, StudentRef } from './student-record.service';

const TIMELINE_PAGE_SIZE = 20;

function toTimelineEntry({ lesson, log, items }: LoggedLesson): TimelineEntryDto {
  const { id: lessonId, startsAt, durationMin, status, isMakeup } = lesson;
  const countOf = (kind: string) => items.filter((item) => item.kind === kind).length;
  const digest = log && {
    topic: log.topic,
    homework: log.homework,
    vocabularyCount: countOf('vocabulary'),
    errorCount: countOf('error'),
  };
  return { lessonId, startsAt, durationMin, status, isMakeup, log: digest };
}

/** What the teacher reads about one student's lessons. */
@Injectable()
export class TeacherProgressService {
  constructor(
    private readonly students: StudentsService,
    private readonly contracts: ContractsService,
    private readonly records: StudentRecordService,
    private readonly clock: Clock,
  ) {}

  async timeline(ref: StudentRef, cursor?: string): Promise<TimelineDto> {
    await this.students.getForTeacher(ref.teacherId, ref.studentId);
    const newest = (await this.records.load(ref)).reverse();
    const page = paginate(newest, {
      cursor: readCursor(cursor),
      limit: TIMELINE_PAGE_SIZE,
      order: 'desc',
      positionOf: ({ lesson }) => ({ at: lesson.startsAt, id: lesson.id }),
    });
    return { items: page.items.map(toTimelineEntry), nextCursor: page.nextCursor };
  }

  async summary(ref: StudentRef): Promise<StudentSummaryDto> {
    const { teacherId, studentId } = ref;
    const { cefrLevel, goals } = await this.students.get(teacherId, studentId);
    const record = await this.records.load(ref);
    const { balance } = await this.contracts.getBalance(teacherId, studentId);
    return {
      cefrLevel,
      goals,
      activeContract: await this.activeContract(ref),
      creditBalance: balance,
      ...this.lessonFigures(record),
      ...this.itemFigures(record),
    };
  }

  private async activeContract({ teacherId, studentId }: StudentRef) {
    const contracts = await this.contracts.getActiveContracts(teacherId, { studentId });
    const newest = contracts.at(-1);
    if (!newest) return null;
    const { id, type, priceCents, lessonsPerPack, startsOn, endsOn } = newest;
    return { id, type, priceCents, lessonsPerPack, startsOn, endsOn };
  }

  private lessonFigures(record: LoggedLesson[]) {
    const now = this.clock.now();
    const lessons = record.map(({ lesson }) => lesson);
    const given = lessons.filter(
      ({ status, startsAt }) => status !== 'canceled' && startsAt <= now,
    );
    const next = lessons.find(({ status, startsAt }) => status === 'scheduled' && startsAt > now);
    return {
      attendanceRate90d: attendanceRate(inAttendanceWindow(lessons, now)),
      lessonsCompleted: lessons.filter(({ status }) => status === 'completed').length,
      lastLessonAt: given.at(-1)?.startsAt ?? null,
      nextLessonAt: next?.startsAt ?? null,
    };
  }

  private itemFigures(record: LoggedLesson[]) {
    const items = datedItems(record);
    const vocabulary = items.filter(({ kind }) => kind === 'vocabulary');
    return {
      vocabularyCount: dedupeVocabulary(vocabulary).length,
      recurringErrors: topErrors(items.filter(({ kind }) => kind === 'error')),
    };
  }
}
