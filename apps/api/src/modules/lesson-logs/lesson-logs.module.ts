import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractsModule } from '../contracts';
import { SchedulingModule } from '../scheduling';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { LessonLog } from './entities/lesson-log.entity';
import { LogItem } from './entities/log-item.entity';
import { LessonLogsService } from './lesson-logs.service';
import { MakeupsOverview } from './makeups-overview';
import { OverviewContributors } from './overview-contributors';
import { StudentLessonLogsController } from './student-lesson-logs.controller';
import { StudentLessonsService } from './student-lessons.service';
import { StudentProgressService } from './student-progress.service';
import { StudentRecordService } from './student-record.service';
import { TeacherLessonLogsController } from './teacher-lesson-logs.controller';
import { TeacherProgressService } from './teacher-progress.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([LessonLog, LogItem]),
    TeachersModule,
    StudentsModule,
    ContractsModule,
    SchedulingModule,
  ],
  controllers: [TeacherLessonLogsController, StudentLessonLogsController],
  providers: [
    LessonLogsService,
    StudentRecordService,
    TeacherProgressService,
    StudentLessonsService,
    StudentProgressService,
    OverviewContributors,
    MakeupsOverview,
  ],
  exports: [LessonLogsService, OverviewContributors],
})
export class LessonLogsModule {}
