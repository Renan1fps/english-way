import { Body, Controller, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { AvailabilityService } from './availability.service';
import { AvailabilityDto } from './dto/availability.dto';
import { CreateLessonDto, LessonDto, ListLessonsDto, UpdateLessonDto } from './dto/lesson.dto';
import { LessonViewsService } from './lesson-views.service';
import { LessonsService } from './lessons.service';

const toInstant = (value: string | undefined) => (value ? new Date(value) : undefined);

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
@UseGuards(TeacherGuard)
@Controller('teacher')
export class SchedulingController {
  constructor(
    private readonly availability: AvailabilityService,
    private readonly lessons: LessonsService,
    private readonly views: LessonViewsService,
  ) {}

  @Get('availability')
  @ApiOkResponse({ type: AvailabilityDto })
  async readAvailability(
    @CurrentTeacher() { teacherId }: TeacherContext,
  ): Promise<AvailabilityDto> {
    return { windows: await this.availability.list(teacherId) };
  }

  @Put('availability')
  @ApiOkResponse({ type: AvailabilityDto, description: 'Replaces every window' })
  async replaceAvailability(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() { windows }: AvailabilityDto,
  ): Promise<AvailabilityDto> {
    return { windows: await this.availability.replace(teacherId, windows) };
  }

  @Get('lessons')
  @ApiOkResponse({ type: [LessonDto], description: 'Oldest first, at most 62 days' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  list(
    @CurrentTeacher() teacher: TeacherContext,
    @Query() query: ListLessonsDto,
  ): Promise<LessonDto[]> {
    return this.views.list(teacher, query);
  }

  @Post('lessons')
  @ApiCreatedResponse({ type: LessonDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'SLOT_UNAVAILABLE' })
  async create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() { startsAt, ...body }: CreateLessonDto,
  ): Promise<LessonDto> {
    const input = { ...body, startsAt: new Date(startsAt) };
    return this.views.one(teacherId, await this.lessons.createLesson(teacherId, input));
  }

  @Patch('lessons/:id')
  @ApiOkResponse({ type: LessonDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'LESSON_NOT_SCHEDULED, SLOT_UNAVAILABLE' })
  async update(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
    @Body() { startsAt, durationMin, meetingUrl }: UpdateLessonDto,
  ): Promise<LessonDto> {
    const changes = { startsAt: toInstant(startsAt), durationMin, meetingUrl };
    return this.views.one(teacherId, await this.lessons.reschedule(teacherId, id, changes));
  }
}
