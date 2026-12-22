import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { ThrottlerModuleOptions } from '@nestjs/throttler';
import { AuthThrottlerGuard } from './auth-throttler.guard';
import { byEmail, byPeer, byPeerAndEmail, byVisitor, byVisitorAndEmail } from './trackers';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

// Each route sets its own values; these only declare the two counters.
export const THROTTLER_OPTIONS: ThrottlerModuleOptions = {
  setHeaders: false,
  throttlers: [
    { name: 'primary', limit: 5, ttl: MINUTE_MS },
    { name: 'ceiling', limit: 20, ttl: MINUTE_MS },
  ],
};

/*
 * `primary` is the limit of the product rule. Where it is keyed on the visitor address, which a
 * direct caller can forge, `ceiling` bounds the same route on the address the proxy saw. Behind
 * Vercel that address is shared by many visitors, so the ceilings are deliberately wider.
 */
function rateLimit(...decorators: MethodDecorator[]): MethodDecorator {
  return applyDecorators(
    UseGuards(AuthThrottlerGuard),
    ApiTooManyRequestsResponse({ description: 'RATE_LIMITED' }),
    ...decorators,
  );
}

/** 5 a minute per visitor and email. */
export const LoginRateLimit = (): MethodDecorator =>
  rateLimit(
    Throttle({
      primary: { limit: 5, ttl: MINUTE_MS, getTracker: byVisitorAndEmail },
      ceiling: { limit: 20, ttl: MINUTE_MS, getTracker: byPeerAndEmail },
    }),
  );

/** 5 an hour per visitor. */
export const RegisterRateLimit = (): MethodDecorator =>
  rateLimit(
    Throttle({
      primary: { limit: 5, ttl: HOUR_MS, getTracker: byVisitor },
      ceiling: { limit: 50, ttl: HOUR_MS, getTracker: byPeer },
    }),
  );

/** Actions confirmed by password: 5 an hour per account, against guessing with a stolen session. */
export const PasswordConfirmationRateLimit = (): MethodDecorator =>
  rateLimit(
    SkipThrottle({ ceiling: true }),
    Throttle({ primary: { limit: 5, ttl: HOUR_MS, getTracker: byEmail } }),
  );

/** Invite acceptance: 10 a minute per visitor. */
export const InviteRateLimit = (): MethodDecorator =>
  rateLimit(
    Throttle({
      primary: { limit: 10, ttl: MINUTE_MS, getTracker: byVisitor },
      ceiling: { limit: 60, ttl: MINUTE_MS, getTracker: byPeer },
    }),
  );

/** For routes that send an email on request: 3 an hour per address, counted per route. */
export const EmailRateLimit = (): MethodDecorator =>
  rateLimit(
    SkipThrottle({ ceiling: true }),
    Throttle({ primary: { limit: 3, ttl: HOUR_MS, getTracker: byEmail } }),
  );
