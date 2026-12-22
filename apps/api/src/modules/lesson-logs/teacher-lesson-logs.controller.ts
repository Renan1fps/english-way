import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { ATTENDANCE_FORMULA } from './domain/attendance';
import { LessonLogDto, SavedLessonLogDto, SaveLessonLogDto } from './dto/lesson-log.dto';
import { CursorQueryDto } from './dto/page-query.dto';
import { StudentSummaryDto, TimelineDto } from './dto/teacher-progress.dto';
import { LessonLogsService } from './lesson-logs.service';
import { TeacherProgressService } from './teacher-progress.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
@UseGuards(TeacherGuard)
@Controller('teacher')
export class TeacherLessonLogsController {
  constructor(
    private readonly logs: LessonLogsService,
    private readonly progress: TeacherProgressService,
  ) {}

  @Get('lessons/:id/log')
  @ApiOkResponse({ type: LessonLogDto, description: 'Private fields included' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND, LESSON_LOG_NOT_FOUND' })
  read(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
  ): Promise<LessonLogDto> {
    return this.logs.get(teacherId, id);
  }

  @Put('lessons/:id/log')
  @ApiOkResponse({
    type: SavedLessonLogDto,
    description: 'Creates or overwrites the log; completes a scheduled lesson that has ended',
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'LESSON_NOT_LOGGABLE' })
  save(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
    @Body() body: SaveLessonLogDto,
  ): Promise<SavedLessonLogDto> {
    return this.logs.save(teacherId, id, body);
  }

  @Get('students/:id/timeline')
  @ApiOkResponse({ type: TimelineDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  timeline(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
    @Query() { cursor }: CursorQueryDto,
  ): Promise<TimelineDto> {
    return this.progress.timeline({ teacherId, studentId }, cursor);
  }

  @Get('students/:id/summary')
  @ApiOkResponse({
    type: StudentSummaryDto,
    description: `attendanceRate90d: ${ATTENDANCE_FORMULA}`,
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  summary(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<StudentSummaryDto> {
    return this.progress.summary({ teacherId, studentId });
  }
}
