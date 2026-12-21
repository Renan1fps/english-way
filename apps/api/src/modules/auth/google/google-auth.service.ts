import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { CookieOptions, Response } from 'express';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../../common/clock';
import { AppConfig } from '../../../common/config';
import { runInTransaction } from '../../../common/db';
import { ProblemException } from '../../../common/errors';
import { AuthHooks } from '../auth-hooks';
import { NAME_MAX_LENGTH } from '../dto/register.dto';
import { generateToken } from '../secret-token';
import { SessionsService } from '../sessions.service';
import { TokensService } from '../tokens.service';
import { UsersService } from '../users.service';
import type { UserSummary } from '../users.service';
import { GoogleIdentityClient } from './google-identity.client';
import type { GoogleIdentity } from './google-identity.client';
import { OAUTH_STATE_TTL_MS, readState, signState } from './oauth-state';
import type { OAuthState } from './oauth-state';
import { appUrlFor } from './safe-redirect';

export const OAUTH_STATE_COOKIE = 'th_oauth_state';

// The path the browser sees, which the web rewrite keeps.
const OAUTH_STATE_COOKIE_PATH = '/api/v1/auth/google';
const SIGN_IN_PATH = '/entrar';
const TEACHER_HOME = '/app';
const STUDENT_HOME = '/aluno';
// Longer values would push the cookie past what browsers keep.
const MAX_CARRIED_LENGTH = 1024;

export type StartInput = { invite?: string; next?: string };

export type CallbackInput = { code?: string; state?: string; error?: string; cookie?: string };

function carried(value: string | undefined): string | undefined {
  return value && value.length <= MAX_CARRIED_LENGTH ? value : undefined;
}

function refusal(code: string): ProblemException {
  return new ProblemException(HttpStatus.BAD_REQUEST, code);
}

/** Both methods return where to send the browser; failures land on the sign-in page. */
@Injectable()
export class GoogleAuthService {
  private readonly logger = new Logger(GoogleAuthService.name);

  constructor(
    private readonly google: GoogleIdentityClient,
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly tokens: TokensService,
    private readonly hooks: AuthHooks,
    private readonly config: AppConfig,
    private readonly clock: Clock,
    private readonly dataSource: DataSource,
  ) {}

  start(input: StartInput, response: Response): string {
    const state: OAuthState = {
      nonce: generateToken(),
      codeVerifier: generateToken(),
      expiresAt: this.clock.now().getTime() + OAUTH_STATE_TTL_MS,
      invite: carried(input.invite),
      next: carried(input.next),
    };
    try {
      const { nonce, codeVerifier } = state;
      const url = this.google.authorizationUrl({ state: nonce, nonce, codeVerifier });
      response.cookie(OAUTH_STATE_COOKIE, signState(state, this.config.sessionSecret), {
        ...this.stateCookieOptions(),
        maxAge: OAUTH_STATE_TTL_MS,
      });
      return url;
    } catch (error) {
      return this.failure(error);
    }
  }

  async finish(input: CallbackInput, response: Response): Promise<string> {
    response.clearCookie(OAUTH_STATE_COOKIE, this.stateCookieOptions());
    try {
      const state = this.verifiedState(input);
      const identity = await this.identify(input, state);
      const user = await runInTransaction(this.dataSource, (manager) =>
        this.signInUser(identity, { invite: state.invite, manager }),
      );
      await this.sessions.start(user.id, response);
      return appUrlFor(state.next, this.config.appUrl) ?? (await this.homeOf(user.id, state));
    } catch (error) {
      return this.failure(error);
    }
  }

  private verifiedState({ cookie, state }: CallbackInput): OAuthState {
    const secret = this.config.sessionSecret;
    const stored = cookie ? readState(cookie, { secret, now: this.clock.now() }) : null;
    if (!stored || stored.nonce !== state) throw refusal('GOOGLE_STATE_INVALID');
    return stored;
  }

  private async identify(
    { code, error }: CallbackInput,
    { codeVerifier, nonce }: OAuthState,
  ): Promise<GoogleIdentity> {
    if (error === 'access_denied') throw refusal('GOOGLE_CANCELLED');
    if (!code) throw refusal('GOOGLE_FAILED');
    const identity = await this.google.exchange({ code, codeVerifier, nonce });
    if (!identity.emailVerified) throw refusal('GOOGLE_EMAIL_UNVERIFIED');
    return identity;
  }

  private async signInUser(
    identity: GoogleIdentity,
    { invite, manager }: { invite?: string; manager: EntityManager },
  ): Promise<UserSummary> {
    const existing =
      (await this.users.findByGoogleSub(identity.sub, manager)) ??
      (await this.linkByEmail(identity, manager));
    const user = existing ?? (await this.createUser(identity, manager));
    if (invite) await this.hooks.acceptInvite(user.id, invite, manager);
    // Whoever arrives with an invite is a student, so nobody becomes a teacher for it.
    else if (!existing) await this.hooks.userRegistered(user, manager);
    return user;
  }

  private async linkByEmail(
    { sub, email }: GoogleIdentity,
    manager: EntityManager,
  ): Promise<UserSummary | null> {
    const user = await this.users.findByEmail(email, manager);
    if (!user) return null;
    if (!(await this.users.linkGoogle(user.id, sub, manager))) {
      throw refusal('GOOGLE_ACCOUNT_CONFLICT');
    }
    if (!user.emailVerified) await this.evictUnprovenAccess(user.id, manager);
    await this.users.markEmailVerified(user.id, manager);
    return { ...user, emailVerified: true };
  }

  // Nobody had proved they own this address, so whoever registered it may be someone else. Only the
  // Google account holder keeps access.
  private async evictUnprovenAccess(userId: string, manager: EntityManager): Promise<void> {
    await this.users.removePassword(userId, manager);
    await this.sessions.revokeAll(userId, manager);
    await this.tokens.revokeAccountTokens(userId, manager);
  }

  private createUser(
    { sub, email, name }: GoogleIdentity,
    manager: EntityManager,
  ): Promise<UserSummary> {
    const displayName = (name?.trim() || email.slice(0, email.indexOf('@'))).slice(
      0,
      NAME_MAX_LENGTH,
    );
    return this.users.createFromGoogle({ email, name: displayName, googleSub: sub }, manager);
  }

  private async homeOf(userId: string, { invite }: OAuthState): Promise<string> {
    const { teacher, enrollments } = await this.hooks.contributeToMe(userId);
    const isStudent = !teacher && Boolean(invite || enrollments?.length);
    return new URL(isStudent ? STUDENT_HOME : TEACHER_HOME, this.config.appUrl).toString();
  }

  private failure(error: unknown): string {
    const url = new URL(SIGN_IN_PATH, this.config.appUrl);
    url.searchParams.set('erro', this.errorCode(error));
    return url.toString();
  }

  private errorCode(error: unknown): string {
    if (error instanceof ProblemException) return error.code;
    Sentry.captureException(error);
    this.logger.error({ err: error }, 'Google sign-in failed');
    return 'GOOGLE_FAILED';
  }

  private stateCookieOptions(): CookieOptions {
    const secure = this.config.isProduction;
    return { httpOnly: true, secure, sameSite: 'lax', path: OAUTH_STATE_COOKIE_PATH };
  }
}
