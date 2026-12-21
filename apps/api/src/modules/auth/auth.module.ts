import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications';
import { AuthHooks } from './auth-hooks';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleAuthController } from './google/google-auth.controller';
import { GoogleAuthService } from './google/google-auth.service';
import { GoogleIdentityClient } from './google/google-identity.client';
import { GoogleOidcClient } from './google/google-oidc.client';
import { PasswordController } from './password.controller';
import { PasswordResetService } from './password-reset.service';
import { AuthToken } from './entities/auth-token.entity';
import { Session } from './entities/session.entity';
import { User } from './entities/user.entity';
import { PasswordHasher } from './password-hasher';
import { THROTTLER_OPTIONS } from './rate-limit/rate-limits';
import { SessionGuard } from './session.guard';
import { SessionsService } from './sessions.service';
import { TokensService } from './tokens.service';
import { UsersService } from './users.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Session, AuthToken]),
    ThrottlerModule.forRoot(THROTTLER_OPTIONS),
    NotificationsModule,
  ],
  controllers: [AuthController, GoogleAuthController, PasswordController],
  providers: [
    AuthService,
    AuthHooks,
    UsersService,
    SessionsService,
    TokensService,
    PasswordHasher,
    PasswordResetService,
    GoogleAuthService,
    { provide: GoogleIdentityClient, useClass: GoogleOidcClient },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AuthService, AuthHooks],
})
export class AuthModule {}
