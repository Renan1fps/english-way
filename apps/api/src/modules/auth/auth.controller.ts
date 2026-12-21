import { Body, Controller, Get, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, Public, SESSION_COOKIE } from '../../common/auth';
import type { AuthUser } from '../../common/auth';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { MeDto, RegisteredUserDto } from './dto/me.dto';
import { RegisterDto } from './dto/register.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { EmailRateLimit, LoginRateLimit, RegisterRateLimit } from './rate-limit/rate-limits';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @RegisterRateLimit()
  @Post('register')
  @ApiCreatedResponse({ type: RegisteredUserDto, description: 'Sets the session cookie' })
  @ApiConflictResponse({ description: 'EMAIL_TAKEN' })
  register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RegisteredUserDto> {
    return this.auth.register(body, response);
  }

  @Public()
  @LoginRateLimit()
  @Post('login')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Sets the session cookie' })
  @ApiUnauthorizedResponse({ description: 'INVALID_CREDENTIALS' })
  login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response): Promise<void> {
    return this.auth.login(body, response);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth(SESSION_COOKIE)
  @ApiNoContentResponse({ description: 'Revokes the session and clears the cookie' })
  logout(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.auth.logout(user, response);
  }

  @Get('me')
  @ApiCookieAuth(SESSION_COOKIE)
  @ApiOkResponse({ type: MeDto })
  me(@CurrentUser() user: AuthUser): Promise<MeDto> {
    return this.auth.me(user);
  }

  @Public()
  @Post('email/verify')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Email verified' })
  @ApiBadRequestResponse({ description: 'TOKEN_INVALID' })
  verifyEmail(@Body() body: VerifyEmailDto): Promise<void> {
    return this.auth.verifyEmail(body.token);
  }

  @EmailRateLimit()
  @Post('email/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth(SESSION_COOKIE)
  @ApiNoContentResponse({ description: 'Sends the email, unless already verified' })
  resendVerification(@CurrentUser() user: AuthUser): Promise<void> {
    return this.auth.resendVerification(user);
  }
}
