import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { ShareDto } from './dto/share.dto';
import { ShareService } from './share.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@UseGuards(TeacherGuard)
@Controller('teacher/share')
export class ShareController {
  constructor(private readonly share: ShareService) {}

  @Get('lesson-summary/:lessonId')
  @ApiOkResponse({ type: ShareDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND or LESSON_LOG_NOT_FOUND' })
  lessonSummary(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('lessonId') lessonId: string,
  ): Promise<ShareDto> {
    return this.share.lessonSummary(teacherId, lessonId);
  }

  @Get('charge/:chargeId')
  @ApiOkResponse({ type: ShareDto })
  charge(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('chargeId') chargeId: string,
  ): Promise<ShareDto> {
    return this.share.charge(teacherId, chargeId);
  }

  @Get('reminder/:lessonId')
  @ApiOkResponse({ type: ShareDto })
  @ApiConflictResponse({ description: 'LESSON_NOT_SCHEDULED' })
  reminder(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('lessonId') lessonId: string,
  ): Promise<ShareDto> {
    return this.share.lessonReminder(teacherId, lessonId);
  }

  @Get('makeup/:lessonId')
  @ApiOkResponse({ type: ShareDto })
  @ApiConflictResponse({ description: 'LESSON_NOT_SCHEDULED' })
  @ApiUnprocessableEntityResponse({ description: 'LESSON_NOT_MAKEUP' })
  makeup(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('lessonId') lessonId: string,
  ): Promise<ShareDto> {
    return this.share.makeup(teacherId, lessonId);
  }
}
