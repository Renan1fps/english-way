import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { InviteDto } from './dto/invite.dto';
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
  @ApiCreatedResponse({ type: InviteDto, description: 'Replaces earlier unused invites' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'STUDENT_ALREADY_LINKED' })
  create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<InviteDto> {
    return this.invites.create(teacherId, studentId);
  }
}
