import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractsModule } from '../contracts';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { AvailabilityService } from './availability.service';
import { AvailabilityWindowRecord } from './entities/availability-window.entity';
import { Lesson } from './entities/lesson.entity';
import { GenerateRecurringJob } from './generate-recurring.job';
import { LessonHooks } from './lesson-events';
import { LessonHistoryService } from './lesson-history.service';
import { LessonViewsService } from './lesson-views.service';
import { LessonsService } from './lessons.service';
import { RecurringLessonsService } from './recurring-lessons.service';
import { SchedulingController } from './scheduling.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([AvailabilityWindowRecord, Lesson]),
    ContractsModule,
    StudentsModule,
    TeachersModule,
  ],
  controllers: [SchedulingController],
  providers: [
    AvailabilityService,
    LessonsService,
    LessonViewsService,
    LessonHooks,
    LessonHistoryService,
    RecurringLessonsService,
    GenerateRecurringJob,
  ],
  exports: [LessonsService, LessonHistoryService, LessonHooks],
})
export class SchedulingModule {}
