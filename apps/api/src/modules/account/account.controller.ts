import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, SESSION_COOKIE } from '../../common/auth';
import type { AuthUser } from '../../common/auth';
import { PasswordConfirmationRateLimit } from '../auth';
import { CurrentTeacher, SkipAccessPolicy, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { AccountDeletionService } from './account-deletion.service';
import { AccountExportService } from './account-export.service';
import { DeleteAccountDto } from './dto/delete-account.dto';

const PASSWORD_ERRORS = 'INVALID_PASSWORD or PASSWORD_NOT_SET';

@ApiTags('account')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@Controller()
export class AccountController {
  constructor(
    private readonly deletion: AccountDeletionService,
    private readonly exports: AccountExportService,
  ) {}

  // Never gated by the subscription: erasure is a legal right.
  @UseGuards(TeacherGuard)
  @SkipAccessPolicy()
  @PasswordConfirmationRateLimit()
  @Delete('teacher/account')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The account and its data are gone' })
  @ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
  @ApiUnprocessableEntityResponse({ description: PASSWORD_ERRORS })
  deleteTeacher(
    @CurrentTeacher() { teacherId, userId }: TeacherContext,
    @Body() { password }: DeleteAccountDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.deletion.deleteTeacher({ teacherId, userId, password, response });
  }

  @PasswordConfirmationRateLimit()
  @Delete('student/account')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The user is gone and unlinked from every teacher' })
  @ApiConflictResponse({ description: 'TEACHER_ACCOUNT' })
  @ApiUnprocessableEntityResponse({ description: PASSWORD_ERRORS })
  deleteStudent(
    @CurrentUser() { userId }: AuthUser,
    @Body() { password }: DeleteAccountDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.deletion.deleteStudent({ userId, password, response });
  }

  @Get('me/export')
  @Header('Content-Disposition', 'attachment; filename="teacherhub-meus-dados.json"')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ description: 'Everything about the signed-in user', type: Object })
  export(@CurrentUser() { userId }: AuthUser): Promise<object> {
    return this.exports.export(userId);
  }
}
