import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { IS_PUBLIC_KEY, SESSION_COOKIE } from '../../common/auth';
import type { AuthenticatedRequest } from '../../common/auth';
import { ProblemException } from '../../common/errors';
import { SessionsService } from './sessions.service';

/** Global: a route is private unless it says `@Public()`. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;
    const http = context.switchToHttp();
    const request = http.getRequest<Request & AuthenticatedRequest>();
    const token: unknown = request.cookies?.[SESSION_COOKIE];
    const user =
      typeof token === 'string'
        ? await this.sessions.authenticate(token, http.getResponse<Response>())
        : null;
    if (!user) {
      throw new ProblemException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Sign in first');
    }
    request.user = user;
    return true;
  }
}
