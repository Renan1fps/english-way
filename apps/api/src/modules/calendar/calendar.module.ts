import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SchedulingModule } from '../scheduling';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { CalendarConnectionsService } from './calendar-connections.service';
import { CalendarLessonListener } from './calendar-lesson-listener';
import { CalendarOauthService } from './calendar-oauth.service';
import { CalendarController } from './calendar.controller';
import { CalendarJobs } from './calendar.jobs';
import { CalendarConnection } from './entities/calendar-connection.entity';
import { GoogleApiCalendarClient } from './google-api-calendar.client';
import { GoogleCalendarClient } from './google-calendar.client';
import { LessonSyncService } from './lesson-sync.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([CalendarConnection]),
    SchedulingModule,
    StudentsModule,
    TeachersModule,
  ],
  controllers: [CalendarController],
  exports: [CalendarConnectionsService],
  providers: [
    CalendarConnectionsService,
    CalendarOauthService,
    LessonSyncService,
    CalendarJobs,
    CalendarLessonListener,
    { provide: GoogleCalendarClient, useClass: GoogleApiCalendarClient },
  ],
})
export class CalendarModule {}
