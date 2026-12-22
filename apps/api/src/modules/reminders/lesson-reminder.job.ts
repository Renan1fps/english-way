import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { AppConfig } from '../../common/config';
import { JobHandler } from '../../common/jobs';
import type { CronPayload } from '../../common/jobs';
import { AuthService } from '../auth';
import { EmailQueue, formatMoment } from '../notifications';
import { LessonsService } from '../scheduling';
import type { LessonSummary } from '../scheduling';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { lessonsPath } from './student-area';

declare module '../../common/jobs' {
  interface JobPayloads {
    'notifications.lesson-reminder': CronPayload;
  }
}

const HOUR_MS = 60 * 60 * 1000;
// One hour wide, as is the schedule, so that consecutive runs cover every lesson.
const WINDOW_START_MS = 23 * HOUR_MS;
const WINDOW_END_MS = 24 * HOUR_MS;

@Injectable()
export class LessonReminderJob {
  constructor(
    private readonly lessons: LessonsService,
    private readonly students: StudentsService,
    private readonly teachers: TeachersService,
    private readonly auth: AuthService,
    private readonly emails: EmailQueue,
    private readonly config: AppConfig,
    private readonly logger: PinoLogger,
  ) {}

  /** Hourly: emails the students whose lesson starts in 23 to 24 hours. */
  @JobHandler('notifications.lesson-reminder', { cron: '0 * * * *' })
  async remind({ scheduledFor }: CronPayload): Promise<void> {
    const at = new Date(scheduledFor).getTime();
    const from = new Date(at + WINDOW_START_MS);
    const to = new Date(at + WINDOW_END_MS);
    const lessons = await this.lessons.listStartingBetween({ from, to });
    for (const lesson of lessons) await this.remindOf(lesson);
    this.logger.info({ scheduledFor, lessons: lessons.length }, 'Queued lesson reminders');
  }

  /** A student without an account has no address to receive it. */
  private async remindOf({ id, teacherId, studentId, startsAt }: LessonSummary): Promise<void> {
    const { userId, name } = await this.students.getContact(teacherId, studentId);
    const user = userId ? await this.auth.findUserById(userId) : null;
    if (!user) return;
    const { displayName, timezone } = await this.teachers.getById(teacherId);
    const data = {
      name,
      teacherName: displayName,
      startsAt: formatMoment(startsAt, timezone),
      link: new URL(lessonsPath(studentId), this.config.appUrl).toString(),
    };
    await this.emails.enqueue(
      { to: user.email, template: 'lesson-reminder', data },
      // A moved lesson is announced again, with its new time.
      { idempotencyKey: `lesson-reminder:${id}:${startsAt.toISOString()}` },
    );
  }
}
