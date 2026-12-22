import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentEnrollment, EnrollmentGuard } from '../students';
import type { EnrollmentContext } from '../students';
import { ATTENDANCE_FORMULA } from './domain/attendance';
import { StudentLessonsQueryDto, VocabularyQueryDto } from './dto/page-query.dto';
import {
  HomeworkDto,
  OverviewDto,
  ProgressDto,
  StudentLessonDetailDto,
  StudentLessonsDto,
  VocabularyDto,
} from './dto/student-area.dto';
import { StudentLessonsService } from './student-lessons.service';
import { StudentProgressService } from './student-progress.service';

@ApiTags('student')
@ApiCookieAuth(SESSION_COOKIE)
@ApiParam({ name: 'sid', format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
@UseGuards(EnrollmentGuard)
@Controller('student/enrollments/:sid')
export class StudentLessonLogsController {
  constructor(
    private readonly lessons: StudentLessonsService,
    private readonly figures: StudentProgressService,
  ) {}

  @Get('lessons')
  @ApiOkResponse({ type: StudentLessonsDto })
  list(
    @CurrentEnrollment() enrollment: EnrollmentContext,
    @Query() query: StudentLessonsQueryDto,
  ): Promise<StudentLessonsDto> {
    return this.lessons.list(enrollment, query);
  }

  @Get('lessons/:lessonId')
  @ApiOkResponse({ type: StudentLessonDetailDto, description: 'With the shared part of the log' })
  read(
    @CurrentEnrollment() enrollment: EnrollmentContext,
    @Param('lessonId') lessonId: string,
  ): Promise<StudentLessonDetailDto> {
    return this.lessons.get(enrollment, lessonId);
  }

  @Get('vocabulary')
  @ApiOkResponse({ type: VocabularyDto, description: 'One entry per word, the latest' })
  vocabulary(
    @CurrentEnrollment() enrollment: EnrollmentContext,
    @Query() query: VocabularyQueryDto,
  ): Promise<VocabularyDto> {
    return this.lessons.vocabulary(enrollment, query);
  }

  @Get('homework')
  @ApiOkResponse({ type: [HomeworkDto], description: 'Latest lesson first' })
  homework(@CurrentEnrollment() enrollment: EnrollmentContext): Promise<HomeworkDto[]> {
    return this.lessons.homework(enrollment);
  }

  @Get('progress')
  @ApiOkResponse({ type: ProgressDto, description: `attendanceRate: ${ATTENDANCE_FORMULA}` })
  progress(@CurrentEnrollment() enrollment: EnrollmentContext): Promise<ProgressDto> {
    return this.figures.progress(enrollment, enrollment.teacherTimezone);
  }

  @Get('overview')
  @ApiOkResponse({ type: OverviewDto })
  overview(@CurrentEnrollment() enrollment: EnrollmentContext): Promise<OverviewDto> {
    return this.figures.overview(enrollment);
  }
}
