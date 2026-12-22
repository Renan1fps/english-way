import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { auth, calendar } from '@googleapis/calendar';
import type { calendar_v3 } from '@googleapis/calendar';
import { AppConfig } from '../../common/config';
import { ProblemException } from '../../common/errors';
import type { LessonEvent } from './domain/lesson-event';
import { CALENDAR_SCOPE, CalendarAuthError, GoogleCalendarClient } from './google-calendar.client';
import type {
  CalendarAccess,
  CalendarGrant,
  ConsentRequest,
  SavedEvent,
} from './google-calendar.client';

// Through the web origin, so that the session and state cookies come back.
const CALLBACK_PATH = '/api/v1/teacher/calendar/callback';
const MISSING_STATUSES = [404, 410];

type ApiError = { response?: { status?: number; data?: { error?: unknown } }; message?: string };

function statusOf(error: unknown): number | undefined {
  return (error as ApiError).response?.status;
}

function isRefused(error: unknown): boolean {
  const data = (error as ApiError).response?.data;
  return statusOf(error) === 401 || data?.error === 'invalid_grant';
}

async function refusable<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (!isRefused(error)) throw error;
    throw new CalendarAuthError((error as ApiError).message, { cause: error });
  }
}

function toRequestBody(event: LessonEvent): calendar_v3.Schema$Event {
  const { id, summary, description, startsAt, endsAt, withMeet } = event;
  const conferenceData = {
    createRequest: { requestId: id, conferenceSolutionKey: { type: 'hangoutsMeet' } },
  };
  return {
    ...{ id, summary, description, status: 'confirmed' },
    start: { dateTime: startsAt.toISOString() },
    end: { dateTime: endsAt.toISOString() },
    ...(withMeet && { conferenceData }),
  };
}

@Injectable()
export class GoogleApiCalendarClient extends GoogleCalendarClient {
  constructor(private readonly config: AppConfig) {
    super();
  }

  authorizationUrl({ state, codeVerifier }: ConsentRequest): string {
    const url = new URL(
      this.oauth().generateAuthUrl({
        scope: [CALENDAR_SCOPE],
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: true,
        state,
      }),
    );
    url.searchParams.set(
      'code_challenge',
      createHash('sha256').update(codeVerifier).digest('base64url'),
    );
    url.searchParams.set('code_challenge_method', 'S256');
    return url.toString();
  }

  async exchange(exchange: { code: string; codeVerifier: string }): Promise<CalendarGrant> {
    const { code, codeVerifier } = exchange;
    const { tokens } = await this.oauth().getToken({ code, codeVerifier });
    const refreshToken = tokens.refresh_token ?? undefined;
    return { refreshToken, scopes: tokens.scope?.split(' ') ?? [] };
  }

  async revoke(refreshToken: string): Promise<void> {
    await this.oauth().revokeToken(refreshToken);
  }

  async saveEvent(access: CalendarAccess, event: LessonEvent): Promise<SavedEvent> {
    const events = this.eventsOf(access);
    const params = { calendarId: access.calendarId, conferenceDataVersion: 1 };
    const requestBody = toRequestBody(event);
    const saved = await refusable(async () => {
      try {
        return await events.insert({ ...params, requestBody });
      } catch (error) {
        // The id is taken, even by a deleted event, which "confirmed" brings back.
        if (statusOf(error) !== HttpStatus.CONFLICT) throw error;
        return events.patch({ ...params, eventId: event.id, requestBody });
      }
    });
    return { meetUrl: saved.data.hangoutLink ?? null };
  }

  async deleteEvent(access: CalendarAccess, eventId: string): Promise<void> {
    const events = this.eventsOf(access);
    await refusable(async () => {
      try {
        await events.delete({ calendarId: access.calendarId, eventId });
      } catch (error) {
        if (!MISSING_STATUSES.includes(statusOf(error) ?? 0)) throw error;
      }
    });
  }

  private eventsOf({ refreshToken }: CalendarAccess): calendar_v3.Resource$Events {
    const client = this.oauth();
    client.setCredentials({ refresh_token: refreshToken });
    return calendar({ version: 'v3', auth: client }).events;
  }

  private oauth() {
    const credentials = this.config.google;
    if (!credentials) {
      throw new ProblemException(HttpStatus.SERVICE_UNAVAILABLE, 'GOOGLE_UNAVAILABLE');
    }
    const redirectUri = new URL(CALLBACK_PATH, this.config.appUrl).toString();
    return new auth.OAuth2({ ...credentials, redirectUri });
  }
}
