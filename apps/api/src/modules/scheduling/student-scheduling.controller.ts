import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentEnrollment, EnrollmentGuard } from '../students';
import type { EnrollmentContext } from '../students';
import { CancellationsService } from './cancellations.service';
import { CancelLessonDto, CancellationDto } from './dto/cancellation.dto';
import {
  BookedMakeupDto,
  BookMakeupDto,
  MakeupDto,
  MakeupSlotDto,
  MakeupSlotsDto,
} from './dto/makeup.dto';
import { LessonViewsService } from './lesson-views.service';
import { MakeupBookingService } from './makeup-booking.service';
import { MakeupsService } from './makeups.service';

@ApiTags('student')
@ApiCookieAuth(SESSION_COOKIE)
@ApiParam({ name: 'sid', format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@UseGuards(EnrollmentGuard)
@Controller('student/enrollments/:sid')
export class StudentSchedulingController {
  constructor(
    private readonly cancellations: CancellationsService,
    private readonly makeups: MakeupsService,
    private readonly booking: MakeupBookingService,
    private readonly views: LessonViewsService,
  ) {}

  @Post('lessons/:lessonId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CancellationDto })
  @ApiConflictResponse({ description: 'LESSON_NOT_CANCELABLE' })
  async cancel(
    @CurrentEnrollment() { teacherId, studentId }: EnrollmentContext,
    @Param('lessonId') lessonId: string,
    @Body() { reason }: CancelLessonDto,
  ): Promise<CancellationDto> {
    const request = { teacherId, studentId, lessonId, reason, canceledBy: 'student' as const };
    const { lesson, outcome } = await this.cancellations.cancel(request);
    return { lesson: await this.views.one(teacherId, lesson), outcome };
  }

  @Get('makeups')
  @ApiOkResponse({ type: [MakeupDto], description: 'Unused and not expired' })
  list(@CurrentEnrollment() enrollment: EnrollmentContext): Promise<MakeupDto[]> {
    return this.makeups.listOpen(enrollment);
  }

  @Get('makeup-slots')
  @ApiOkResponse({ type: [MakeupSlotDto], description: 'Empty without a valid make-up' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  findSlots(
    @CurrentEnrollment() enrollment: EnrollmentContext,
    @Query() { from, to }: MakeupSlotsDto,
  ): Promise<MakeupSlotDto[]> {
    return this.booking.findSlots(enrollment, { from, until: to });
  }

  @Post('makeups')
  @ApiCreatedResponse({ type: BookedMakeupDto })
  @ApiConflictResponse({ description: 'SLOT_UNAVAILABLE' })
  @ApiUnprocessableEntityResponse({
    description: 'POLICY_MAKEUP_NONE, POLICY_MAKEUP_EXPIRED, SLOT_IN_PAST, SLOT_TOO_SOON, …',
  })
  async book(
    @CurrentEnrollment() enrollment: EnrollmentContext,
    @Body() { startsAt }: BookMakeupDto,
  ): Promise<BookedMakeupDto> {
    const lesson = await this.booking.book(enrollment, new Date(startsAt));
    return { lesson: await this.views.one(enrollment.teacherId, lesson) };
  }
}
