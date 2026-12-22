import { Injectable, OnModuleInit } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { JobsService } from '../../common/jobs';
import { LessonHooks } from '../scheduling';
import type { LessonSummary } from '../scheduling';
import { SYNC_JOB } from './calendar-job-names';

/** Every change to a lesson asks for a sync, stored with the change itself. */
@Injectable()
export class CalendarLessonListener implements OnModuleInit {
  constructor(
    private readonly hooks: LessonHooks,
    private readonly jobs: JobsService,
  ) {}

  onModuleInit(): void {
    const requestSync = ({ id: lessonId, teacherId }: LessonSummary, tx: EntityManager) =>
      this.jobs.enqueue(SYNC_JOB, { lessonId, teacherId }, { tx, singletonKey: lessonId });
    this.hooks.register({
      onScheduled: requestSync,
      onRescheduled: requestSync,
      onCanceled: requestSync,
    });
  }
}
