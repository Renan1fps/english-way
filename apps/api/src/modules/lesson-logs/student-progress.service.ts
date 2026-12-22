import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { ContractsService } from '../contracts';
import { LevelsService } from '../students';
import { attendanceRate, inAttendanceWindow } from './domain/attendance';
import { toSharedLog } from './domain/sharing';
import { countByMonth } from './domain/vocabulary';
import type { LastLessonSummaryDto, OverviewDto, ProgressDto } from './dto/student-area.dto';
import { OverviewContributors } from './overview-contributors';
import { hasEnded, StudentLessonsService, toStudentLesson } from './student-lessons.service';
import { StudentRecordService } from './student-record.service';
import type { LoggedLesson, StudentRef } from './student-record.service';

const NEXT_LESSONS = 3;

@Injectable()
export class StudentProgressService {
  constructor(
    private readonly records: StudentRecordService,
    private readonly lessons: StudentLessonsService,
    private readonly levels: LevelsService,
    private readonly contracts: ContractsService,
    private readonly contributors: OverviewContributors,
    private readonly clock: Clock,
  ) {}

  async progress(ref: StudentRef, timezone: string): Promise<ProgressDto> {
    const lessons = (await this.records.load(ref)).map(({ lesson }) => lesson);
    const words = await this.lessons.sharedVocabulary(ref);
    const levels = await this.levels.list(ref);
    return {
      // The note of an assessment is the teacher's.
      levelHistory: levels.map((level) => ({ ...level, note: null })),
      attendanceRate: attendanceRate(inAttendanceWindow(lessons, this.clock.now())),
      lessonsCompleted: lessons.filter(({ status }) => status === 'completed').length,
      vocabularyCount: words.length,
      vocabularyByMonth: countByMonth(words, timezone),
    };
  }

  async overview(ref: StudentRef): Promise<OverviewDto> {
    const record = await this.records.load(ref);
    const now = this.clock.now();
    const next = record
      .map(({ lesson }) => lesson)
      .filter((lesson) => lesson.status === 'scheduled' && !hasEnded(lesson, now))
      .slice(0, NEXT_LESSONS);
    const { balance } = await this.contracts.getBalance(ref.teacherId, ref.studentId);
    return {
      nextLessons: next.map(toStudentLesson),
      creditBalance: balance,
      openMakeups: await this.contributors.total('openMakeups', ref),
      amountDueCents: await this.contributors.total('amountDueCents', ref),
      lastLessonSummary: this.lastSummary(record),
    };
  }

  /** Of the latest lesson that has started and has a log. */
  private lastSummary(record: LoggedLesson[]): LastLessonSummaryDto | null {
    const now = this.clock.now();
    const last = record.filter(({ lesson, log }) => log && lesson.startsAt <= now).at(-1);
    if (!last?.log) return null;
    const { topic, homework, notesShared } = toSharedLog(last.log, []);
    const { id: lessonId, startsAt } = last.lesson;
    return { lessonId, startsAt, topic, homework, notesShared };
  }
}
