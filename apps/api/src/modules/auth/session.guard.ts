import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { IS_PUBLIC_KEY, READS_SESSION_KEY, SESSION_COOKIE } from '../../common/auth';
import type { AuthenticatedRequest, AuthUser } from '../../common/auth';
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
    const isPublic = this.marked(IS_PUBLIC_KEY, context);
    if (isPublic && !this.marked(READS_SESSION_KEY, context)) return true;
    const http = context.switchToHttp();
    const request = http.getRequest<Request & AuthenticatedRequest>();
    const user = await this.authenticate(request, http.getResponse<Response>());
    if (user) request.user = user;
    else if (!isPublic) {
      throw new ProblemException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Sign in first');
    }
    return true;
  }

  private marked(key: string, context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    return Boolean(this.reflector.getAllAndOverride<boolean>(key, targets));
  }

  private async authenticate(request: Request, response: Response): Promise<AuthUser | null> {
    const token: unknown = request.cookies?.[SESSION_COOKIE];
    return typeof token === 'string' ? this.sessions.authenticate(token, response) : null;
  }
}
