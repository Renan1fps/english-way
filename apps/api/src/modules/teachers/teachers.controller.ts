import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher } from './current-teacher.decorator';
import type { TeacherContext } from './current-teacher.decorator';
import { TeacherProfileDto } from './dto/teacher-profile.dto';
import { UpdateTeacherProfileDto } from './dto/update-teacher-profile.dto';
import { TeacherGuard } from './teacher.guard';
import { TeachersService } from './teachers.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
@Controller('teacher/profile')
export class TeachersController {
  constructor(private readonly teachers: TeachersService) {}

  @Get()
  @ApiOkResponse({ type: TeacherProfileDto })
  read(@CurrentTeacher() { teacherId }: TeacherContext): Promise<TeacherProfileDto> {
    return this.teachers.getById(teacherId);
  }

  @Patch()
  @ApiOkResponse({ type: TeacherProfileDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  update(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() body: UpdateTeacherProfileDto,
  ): Promise<TeacherProfileDto> {
    return this.teachers.updateProfile(teacherId, body);
  }
}
