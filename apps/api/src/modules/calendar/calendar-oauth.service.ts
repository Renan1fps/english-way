import { Injectable, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { CookieOptions, Response } from 'express';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { CryptoService } from '../../common/crypto';
import { OAUTH_STATE_TTL_MS, readState, signState } from '../auth';
import { CalendarConnectionsService } from './calendar-connections.service';
import { CALENDAR_SCOPE, GoogleCalendarClient } from './google-calendar.client';

export const CALENDAR_STATE_COOKIE = 'th_calendar_state';

// The path the browser sees, which the web rewrite keeps.
const STATE_COOKIE_PATH = '/api/v1/teacher/calendar';
// Keeps a sign-in state from passing as a calendar one, both signed with the session secret.
const STATE_PURPOSE = 'google-calendar-state';
const SETTINGS_PATH = '/app/configuracoes';

type CalendarState = {
  nonce: string;
  codeVerifier: string;
  expiresAt: number;
  teacherId: string;
};

export type CalendarCallback = { code?: string; state?: string; cookie?: string };

/** Both methods return where to send the browser; failures land on the settings page. */
@Injectable()
export class CalendarOauthService {
  private readonly logger = new Logger(CalendarOauthService.name);

  constructor(
    private readonly google: GoogleCalendarClient,
    private readonly connections: CalendarConnectionsService,
    private readonly crypto: CryptoService,
    private readonly config: AppConfig,
    private readonly clock: Clock,
  ) {}

  start(teacherId: string, response: Response): string {
    const state: CalendarState = {
      nonce: this.crypto.randomToken(),
      codeVerifier: this.crypto.randomToken(),
      expiresAt: this.clock.now().getTime() + OAUTH_STATE_TTL_MS,
      teacherId,
    };
    try {
      const { nonce, codeVerifier } = state;
      const url = this.google.authorizationUrl({ state: nonce, codeVerifier });
      const signed = signState(state, this.config.sessionSecret, STATE_PURPOSE);
      const options = { ...this.cookieOptions(), maxAge: OAUTH_STATE_TTL_MS };
      response.cookie(CALENDAR_STATE_COOKIE, signed, options);
      return url;
    } catch (error) {
      this.report(error);
      return this.settingsUrl('erro');
    }
  }

  async finish(teacherId: string, callback: CalendarCallback, response: Response): Promise<string> {
    response.clearCookie(CALENDAR_STATE_COOKIE, this.cookieOptions());
    const state = this.verifiedState(callback);
    // No code means the teacher declined on Google's screen.
    if (!callback.code || state?.teacherId !== teacherId) return this.settingsUrl('erro');
    try {
      const exchange = { code: callback.code, codeVerifier: state.codeVerifier };
      const { refreshToken, scopes } = await this.google.exchange(exchange);
      // Google lets the teacher untick the calendar permission and still continue.
      if (!refreshToken || !scopes.includes(CALENDAR_SCOPE)) return this.settingsUrl('erro');
      await this.connections.connect(teacherId, refreshToken);
      return this.settingsUrl('ok');
    } catch (error) {
      this.report(error);
      return this.settingsUrl('erro');
    }
  }

  private verifiedState({ cookie, state }: CalendarCallback): CalendarState | null {
    if (!cookie) return null;
    const stored = readState<CalendarState>(cookie, {
      secret: this.config.sessionSecret,
      now: this.clock.now(),
      purpose: STATE_PURPOSE,
    });
    return stored && stored.nonce === state ? stored : null;
  }

  private settingsUrl(outcome: 'ok' | 'erro'): string {
    const url = new URL(SETTINGS_PATH, this.config.appUrl);
    url.searchParams.set('calendar', outcome);
    return url.toString();
  }

  private report(error: unknown): void {
    Sentry.captureException(error);
    this.logger.error({ err: error }, 'Calendar connection failed');
  }

  private cookieOptions(): CookieOptions {
    const secure = this.config.isProduction;
    return { httpOnly: true, secure, sameSite: 'lax', path: STATE_COOKIE_PATH };
  }
}
