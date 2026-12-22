import type { LessonEvent } from '../../src/modules/calendar/domain/lesson-event';
import {
  CALENDAR_SCOPE,
  GoogleCalendarClient,
} from '../../src/modules/calendar/google-calendar.client';
import type {
  CalendarAccess,
  CalendarGrant,
  ConsentRequest,
  SavedEvent,
} from '../../src/modules/calendar/google-calendar.client';

/** A calendar in memory. Set `failure` to make every call to the events reject with it. */
export class FakeGoogleCalendar extends GoogleCalendarClient {
  readonly events = new Map<string, LessonEvent>();
  readonly accesses: CalendarAccess[] = [];
  readonly revoked: string[] = [];
  grant: CalendarGrant = { refreshToken: 'refresh-token', scopes: [CALENDAR_SCOPE] };
  failure: Error | null = null;

  reset(): void {
    this.events.clear();
    this.accesses.length = 0;
    this.revoked.length = 0;
    this.grant = { refreshToken: 'refresh-token', scopes: [CALENDAR_SCOPE] };
    this.failure = null;
  }

  authorizationUrl({ state }: ConsentRequest): string {
    return `https://accounts.google.test/auth?state=${state}`;
  }

  async exchange(): Promise<CalendarGrant> {
    return this.grant;
  }

  async revoke(refreshToken: string): Promise<void> {
    if (this.failure) throw this.failure;
    this.revoked.push(refreshToken);
  }

  async saveEvent(access: CalendarAccess, event: LessonEvent): Promise<SavedEvent> {
    this.call(access);
    this.events.set(event.id, event);
    return { meetUrl: event.withMeet ? `https://meet.google.test/${event.id}` : null };
  }

  async deleteEvent(access: CalendarAccess, eventId: string): Promise<void> {
    this.call(access);
    this.events.delete(eventId);
  }

  private call(access: CalendarAccess): void {
    if (this.failure) throw this.failure;
    this.accesses.push(access);
  }
}
