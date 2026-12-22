import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, Public, PublicWithSession } from '../../common/auth';
import type { AuthUser } from '../../common/auth';
import { InviteRateLimit } from '../auth';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { InvitePreviewDto } from './dto/invite.dto';
import { InvitesService } from './invites.service';

@ApiTags('auth')
@Controller('auth/invites/:token')
export class InviteAcceptanceController {
  constructor(private readonly invites: InvitesService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: InvitePreviewDto })
  @ApiNotFoundResponse({ description: 'INVITE_INVALID' })
  preview(@Param('token') token: string): Promise<InvitePreviewDto> {
    return this.invites.preview(token);
  }

  @PublicWithSession()
  @InviteRateLimit()
  @Post('accept')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Linked. Without a session, creates the account and sets the cookie.',
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiNotFoundResponse({ description: 'INVITE_INVALID' })
  @ApiConflictResponse({
    description: 'ACCOUNT_EXISTS_LOGIN_REQUIRED, ALREADY_ENROLLED or STUDENT_ALREADY_LINKED',
  })
  @ApiUnprocessableEntityResponse({ description: 'INVITE_EMAIL_REQUIRED' })
  accept(
    @Param('token') token: string,
    @Body() input: AcceptInviteDto,
    @CurrentUser() sessionUser: AuthUser | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.invites.accept({ token, input, sessionUser, response });
  }
}
