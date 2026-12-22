import { Injectable } from '@nestjs/common';
import { JobHandler } from '../../common/jobs';
import type { JobPayloads } from '../../common/jobs';
import { FULL_SYNC_JOB, SYNC_JOB } from './calendar-job-names';
import { LessonSyncService } from './lesson-sync.service';

@Injectable()
export class CalendarJobs {
  constructor(private readonly lessons: LessonSyncService) {}

  @JobHandler(SYNC_JOB)
  sync(ref: JobPayloads[typeof SYNC_JOB]): Promise<void> {
    return this.lessons.sync(ref);
  }

  @JobHandler(FULL_SYNC_JOB)
  fullSync({ teacherId }: JobPayloads[typeof FULL_SYNC_JOB]): Promise<void> {
    return this.lessons.syncUpcoming(teacherId);
  }
}
