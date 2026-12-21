import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications';
import { AuthHooks } from './auth-hooks';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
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
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthHooks,
    UsersService,
    SessionsService,
    TokensService,
    PasswordHasher,
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AuthService, AuthHooks],
})
export class AuthModule {}
