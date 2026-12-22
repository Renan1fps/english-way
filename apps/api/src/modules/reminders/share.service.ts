import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../common/config';
import { ChargesService } from '../billing';
import { LessonLogsService, toSharedLog } from '../lesson-logs';
import {
  chargeText,
  lessonReminderText,
  lessonSummaryText,
  makeupText,
  toShare,
} from '../notifications';
import type { Share } from '../notifications';
import { LessonsService } from '../scheduling';
import type { LessonSummary } from '../scheduling';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { shareErrors } from './share.errors';
import { lessonsPath, paymentsPath } from './student-area';

/** The WhatsApp messages a teacher shares. Another teacher's data behaves as missing. */
@Injectable()
export class ShareService {
  constructor(
    private readonly lessons: LessonsService,
    private readonly logs: LessonLogsService,
    private readonly charges: ChargesService,
    private readonly students: StudentsService,
    private readonly teachers: TeachersService,
    private readonly config: AppConfig,
  ) {}

  async lessonSummary(teacherId: string, lessonId: string): Promise<Share> {
    const lesson = await this.lessons.getForTeacher(teacherId, lessonId);
    const log = await this.logs.get(teacherId, lessonId);
    const { phone, ...addressee } = await this.addressee(lesson, lessonsPath);
    const timezone = await this.teachers.getTimezone(teacherId);
    const content = { startsAt: lesson.startsAt, timezone, log: toSharedLog(log, log.items) };
    return toShare(lessonSummaryText({ ...addressee, ...content }), phone);
  }

  async charge(teacherId: string, chargeId: string): Promise<Share> {
    const charge = await this.charges.getById(teacherId, chargeId);
    const { phone, ...addressee } = await this.addressee(charge, paymentsPath);
    const { description, amountCents, dueOn } = charge;
    return toShare(chargeText({ ...addressee, description, amountCents, dueOn }), phone);
  }

  async lessonReminder(teacherId: string, lessonId: string): Promise<Share> {
    const lesson = await this.scheduledLesson(teacherId, lessonId);
    return this.announce(lesson, lessonReminderText);
  }

  async makeup(teacherId: string, lessonId: string): Promise<Share> {
    const lesson = await this.scheduledLesson(teacherId, lessonId);
    if (!lesson.isMakeup) throw shareErrors.notMakeup();
    return this.announce(lesson, makeupText);
  }

  private async scheduledLesson(teacherId: string, lessonId: string): Promise<LessonSummary> {
    const lesson = await this.lessons.getForTeacher(teacherId, lessonId);
    if (lesson.status !== 'scheduled') throw shareErrors.notScheduled();
    return lesson;
  }

  private async announce(lesson: LessonSummary, write: typeof makeupText): Promise<Share> {
    const { phone, ...addressee } = await this.addressee(lesson, lessonsPath);
    const timezone = await this.teachers.getTimezone(lesson.teacherId);
    return toShare(write({ ...addressee, startsAt: lesson.startsAt, timezone }), phone);
  }

  private async addressee(
    { teacherId, studentId }: { teacherId: string; studentId: string },
    pathOf: (studentId: string) => string,
  ) {
    const { name, phone, userId } = await this.students.getContact(teacherId, studentId);
    const link = new URL(pathOf(studentId), this.config.appUrl).toString();
    return { studentName: name, phone, link, needsInvite: !userId };
  }
}
