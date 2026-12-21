import { Body, Controller, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../../common/auth';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { PasswordResetService } from './password-reset.service';
import { EmailRateLimit } from './rate-limit/rate-limits';

@ApiTags('auth')
@Controller('auth/password')
export class PasswordController {
  constructor(private readonly passwordReset: PasswordResetService) {}

  @Public()
  @EmailRateLimit()
  @Post('forgot')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Sends the email, if the address is registered' })
  forgot(@Body() body: ForgotPasswordDto): Promise<void> {
    return this.passwordReset.request(body.email);
  }

  @Public()
  @Post('reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Changes the password, revokes every session and sets a new session cookie',
  })
  @ApiBadRequestResponse({ description: 'TOKEN_INVALID' })
  reset(
    @Body() body: ResetPasswordDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.passwordReset.reset(body, response);
  }
}
