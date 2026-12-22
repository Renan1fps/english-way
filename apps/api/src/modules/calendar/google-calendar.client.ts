import type { LessonEvent } from './domain/lesson-event';

export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

export type ConsentRequest = { state: string; codeVerifier: string };

export type CalendarGrant = { refreshToken?: string; scopes: string[] };

export type CalendarAccess = { refreshToken: string; calendarId: string };

export type SavedEvent = { meetUrl: string | null };

/** Google no longer accepts the grant: only the teacher connecting again helps. */
export class CalendarAuthError extends Error {
  override readonly name = 'CalendarAuthError';
}

/** The only way to Google Calendar, so that tests replace it with a fake. */
export abstract class GoogleCalendarClient {
  /** The consent screen URL. Rejects with GOOGLE_UNAVAILABLE when no credentials are set. */
  abstract authorizationUrl(request: ConsentRequest): string;

  abstract exchange(exchange: { code: string; codeVerifier: string }): Promise<CalendarGrant>;

  abstract revoke(refreshToken: string): Promise<void>;

  /** Creates the event or overwrites the one with its id. Rejects with CalendarAuthError. */
  abstract saveEvent(access: CalendarAccess, event: LessonEvent): Promise<SavedEvent>;

  /** A missing event counts as deleted. Rejects with CalendarAuthError. */
  abstract deleteEvent(access: CalendarAccess, eventId: string): Promise<void>;
}
