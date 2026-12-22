import { Injectable, Logger } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { JobsService } from '../../common/jobs';
import { LessonsService } from '../scheduling';
import type { LessonSummary } from '../scheduling';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { CalendarConnectionsService } from './calendar-connections.service';
import type { ActiveConnection } from './calendar-connections.service';
import { SYNC_JOB } from './calendar-job-names';
import { buildLessonEvent, eventIdOf } from './domain/lesson-event';
import { CalendarAuthError, GoogleCalendarClient } from './google-calendar.client';

const WEEKS_AHEAD = 8;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type LessonRef = { teacherId: string; lessonId: string };

/**
 * Makes the calendar match the lesson as it is now, so running twice, or out of order, ends the
 * same. Completed and missed lessons keep their events.
 */
@Injectable()
export class LessonSyncService {
  private readonly logger = new Logger(LessonSyncService.name);

  constructor(
    private readonly connections: CalendarConnectionsService,
    private readonly google: GoogleCalendarClient,
    private readonly lessons: LessonsService,
    private readonly students: StudentsService,
    private readonly jobs: JobsService,
    private readonly config: AppConfig,
    private readonly clock: Clock,
    private readonly teachers: TeachersService,
  ) {}

  async sync(ref: LessonRef): Promise<void> {
    const connection = await this.findConnection(ref.teacherId);
    if (!connection) return;
    const lesson = await this.lessons.findForTeacher(ref.teacherId, ref.lessonId);
    try {
      if (!lesson || lesson.status === 'canceled') await this.remove(connection, ref);
      else if (lesson.status === 'scheduled') await this.save(connection, lesson);
    } catch (error) {
      // Retrying cannot help, so the job succeeds and the teacher is told to connect again.
      if (!(error instanceof CalendarAuthError)) throw error;
      this.logger.warn({ teacherId: ref.teacherId }, 'Google refused the calendar access');
      await connection.markBroken(error.message);
    }
  }

  /** One job per lesson in the next weeks, including canceled ones still in the calendar. */
  async syncUpcoming(teacherId: string): Promise<void> {
    if (!(await this.findConnection(teacherId))) return;
    const from = this.clock.now();
    const to = new Date(from.getTime() + WEEKS_AHEAD * WEEK_MS);
    const upcoming = await this.lessons.list(teacherId, { from, to });
    const outdated = upcoming.filter(
      ({ status, calendarEventId }) =>
        status === 'scheduled' || (status === 'canceled' && calendarEventId !== null),
    );
    for (const { id: lessonId } of outdated) {
      await this.jobs.enqueue(SYNC_JOB, { lessonId, teacherId }, { singletonKey: lessonId });
    }
  }

  /** Null when nothing is to be synced, also for a plan that does not include the calendar. */
  private async findConnection(teacherId: string): Promise<ActiveConnection | null> {
    if (!(await this.teachers.hasFeature(teacherId, 'calendar'))) return null;
    return this.connections.findActive(teacherId);
  }

  private async save(connection: ActiveConnection, lesson: LessonSummary): Promise<void> {
    const { teacherId, studentId, id: lessonId } = lesson;
    const student = await this.students.getForTeacher(teacherId, studentId);
    const event = buildLessonEvent({
      lesson,
      studentName: student.name,
      appUrl: this.config.appUrl,
      withMeet: connection.createMeetLinks,
    });
    const { meetUrl } = await this.google.saveEvent(connection.access, event);
    const record = { calendarEventId: event.id, meetingUrl: meetUrl };
    await this.lessons.recordCalendarEvent(teacherId, lessonId, record);
  }

  private async remove(connection: ActiveConnection, ref: LessonRef): Promise<void> {
    await this.google.deleteEvent(connection.access, eventIdOf(ref.lessonId));
    const record = { calendarEventId: null, meetingUrl: null };
    await this.lessons.recordCalendarEvent(ref.teacherId, ref.lessonId, record);
  }
}
