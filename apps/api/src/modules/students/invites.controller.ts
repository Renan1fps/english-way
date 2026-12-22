import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiPaymentRequiredResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { CreateInviteDto, InviteDto } from './dto/invite.dto';
import { InvitesService } from './invites.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
@Controller('teacher/students/:id/invite')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post()
  @ApiBody({ type: CreateInviteDto, required: false })
  @ApiCreatedResponse({ type: InviteDto, description: 'Replaces earlier unused invites' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'STUDENT_ALREADY_LINKED' })
  @ApiPaymentRequiredResponse({ description: 'STUDENT_LIMIT_REACHED, SUBSCRIPTION_REQUIRED' })
  @ApiUnprocessableEntityResponse({ description: 'STUDENT_EMAIL_REQUIRED' })
  create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
    @Body() { sendEmail }: CreateInviteDto,
  ): Promise<InviteDto> {
    return this.invites.create({ teacherId, studentId, sendEmail });
  }
}
