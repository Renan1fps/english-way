import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { GrantMakeupDto, MakeupDto } from './dto/makeup.dto';
import { MakeupsService } from './makeups.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@UseGuards(TeacherGuard)
@Controller('teacher')
export class MakeupsController {
  constructor(private readonly makeups: MakeupsService) {}

  @Get('students/:id/makeups')
  @ApiOkResponse({ type: [MakeupDto], description: 'Unused and not expired' })
  list(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<MakeupDto[]> {
    return this.makeups.listOpen({ teacherId, studentId });
  }

  @Post('students/:id/makeups')
  @ApiCreatedResponse({ type: MakeupDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  grant(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
    @Body() { expiresAt }: GrantMakeupDto,
  ): Promise<MakeupDto> {
    return this.makeups.grant({ teacherId, studentId }, new Date(expiresAt));
  }

  @Delete('makeups/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: 'MAKEUP_ALREADY_USED' })
  remove(@CurrentTeacher() { teacherId }: TeacherContext, @Param('id') id: string): Promise<void> {
    return this.makeups.remove(teacherId, id);
  }
}
