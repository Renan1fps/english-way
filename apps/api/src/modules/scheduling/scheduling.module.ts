import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractsModule } from '../contracts';
import { PoliciesModule } from '../policies';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { AvailabilityService } from './availability.service';
import { CancellationsService } from './cancellations.service';
import { AvailabilityWindowRecord } from './entities/availability-window.entity';
import { Lesson } from './entities/lesson.entity';
import { MakeupCredit } from './entities/makeup-credit.entity';
import { GenerateRecurringJob } from './generate-recurring.job';
import { LessonHooks } from './lesson-events';
import { LessonHistoryService } from './lesson-history.service';
import { LessonViewsService } from './lesson-views.service';
import { LessonsService } from './lessons.service';
import { MakeupBookingService } from './makeup-booking.service';
import { MakeupsController } from './makeups.controller';
import { MakeupsService } from './makeups.service';
import { RecurringLessonsService } from './recurring-lessons.service';
import { SchedulingController } from './scheduling.controller';
import { StudentSchedulingController } from './student-scheduling.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([AvailabilityWindowRecord, Lesson, MakeupCredit]),
    PoliciesModule,
    ContractsModule,
    StudentsModule,
    TeachersModule,
  ],
  controllers: [SchedulingController, MakeupsController, StudentSchedulingController],
  providers: [
    AvailabilityService,
    LessonsService,
    LessonViewsService,
    LessonHooks,
    LessonHistoryService,
    CancellationsService,
    MakeupsService,
    MakeupBookingService,
    RecurringLessonsService,
    GenerateRecurringJob,
  ],
  exports: [LessonsService, LessonHistoryService, LessonHooks, MakeupsService],
})
export class SchedulingModule {}
