import { Injectable } from '@nestjs/common';
import { JobHandler } from '../../common/jobs';
import { StorageService } from '../../common/storage';
import { teacherFilesPrefix } from './domain/storage-key';

export const PURGE_TEACHER_FILES_JOB = 'materials.purge-teacher-files';

declare module '../../common/jobs' {
  interface JobPayloads {
    'materials.purge-teacher-files': { teacherId: string };
  }
}

@Injectable()
export class PurgeTeacherFilesJob {
  constructor(private readonly storage: StorageService) {}

  @JobHandler(PURGE_TEACHER_FILES_JOB)
  purge({ teacherId }: { teacherId: string }): Promise<void> {
    return this.storage.deletePrefix(teacherFilesPrefix(teacherId));
  }
}
