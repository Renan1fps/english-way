import { Controller, Get, Req, Res } from '@nestjs/common';
import { ApiFoundResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../../common/auth';
import { GoogleAuthService, OAUTH_STATE_COOKIE } from './google-auth.service';

// Browser navigations: no DTO, because a JSON 400 would strand the person, and Google appends
// parameters of its own to the callback.
function text(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

@ApiTags('auth')
@Controller('auth/google')
export class GoogleAuthController {
  constructor(private readonly google: GoogleAuthService) {}

  @Public()
  @Get()
  @ApiQuery({ name: 'invite', required: false })
  @ApiQuery({ name: 'next', required: false, description: 'Relative path of the web app' })
  @ApiFoundResponse({ description: 'To Google, or to /entrar?erro=<code>' })
  start(@Req() request: Request, @Res() response: Response): void {
    const { invite, next } = request.query;
    response.redirect(this.google.start({ invite: text(invite), next: text(next) }, response));
  }

  @Public()
  @Get('callback')
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiFoundResponse({ description: 'Signs in and redirects, or to /entrar?erro=<code>' })
  async callback(@Req() request: Request, @Res() response: Response): Promise<void> {
    const { code, state, error } = request.query;
    const input = {
      code: text(code),
      state: text(state),
      error: text(error),
      cookie: text(request.cookies?.[OAUTH_STATE_COOKIE]),
    };
    response.redirect(await this.google.finish(input, response));
  }
}
