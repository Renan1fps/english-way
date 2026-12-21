import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export type AuthUser = { userId: string; email: string; sessionId: string };

/** The request after the session guard ran. `user` is absent on `@Public()` routes. */
export type AuthenticatedRequest = { user?: AuthUser };

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
