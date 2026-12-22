import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { JobsService } from '../../common/jobs';

/** Handled by scheduling, which depends on this module and not the other way around. */
export const GENERATE_LESSONS_JOB = 'lessons.generate-recurring';

export type LessonSyncRequest = {
  contractId: string;
  /** A pause that was just added: the lessons already booked inside it are removed. */
  pauseId?: string;
};

declare module '../../common/jobs' {
  interface JobPayloads {
    /** Without a contract, the daily run over all of them. */
    'lessons.generate-recurring': Partial<LessonSyncRequest> & { scheduledFor?: string };
  }
}

/** Asks for a contract's lessons to be brought up to date once a change to it commits. */
@Injectable()
export class LessonSyncRequests {
  constructor(private readonly jobs: JobsService) {}

  requestSync(tx: EntityManager, request: LessonSyncRequest): Promise<void> {
    return this.jobs.enqueue(GENERATE_LESSONS_JOB, request, { tx });
  }
}
