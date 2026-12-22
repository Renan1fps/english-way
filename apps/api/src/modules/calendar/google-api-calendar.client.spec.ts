import { auth, calendar } from '@googleapis/calendar';
import { mock } from 'jest-mock-extended';
import type { AppConfig } from '../../common/config';
import { GoogleApiCalendarClient } from './google-api-calendar.client';
import { CALENDAR_SCOPE, CalendarAuthError } from './google-calendar.client';

jest.mock('@googleapis/calendar', () => {
  const actual = jest.requireActual<typeof import('@googleapis/calendar')>('@googleapis/calendar');
  return { auth: actual.auth, calendar: jest.fn() };
});

const events = { insert: jest.fn(), patch: jest.fn(), delete: jest.fn() };
const credentials = { clientId: 'client', clientSecret: 'secret', redirectUri: 'http://unused' };
const config = mock<AppConfig>({ google: credentials, appUrl: 'http://localhost:3001' });
const client = new GoogleApiCalendarClient(config);
const access = { refreshToken: 'refresh', calendarId: 'primary' };
const event = {
  id: 'abc123',
  summary: 'Aula — Bruno Lima',
  description: 'Área do aluno',
  startsAt: new Date('2027-01-18T13:00:00Z'),
  endsAt: new Date('2027-01-18T14:00:00Z'),
  withMeet: false,
};

const apiError = (status: number, error?: string) =>
  Object.assign(new Error(error ?? `HTTP ${status}`), {
    response: { status, data: { error } },
  });

beforeEach(() => {
  jest.mocked(calendar).mockReturnValue({ events } as never);
  events.insert.mockReset().mockResolvedValue({ data: {} });
  events.patch.mockReset().mockResolvedValue({ data: {} });
  events.delete.mockReset().mockResolvedValue({});
});

describe('Consentimento do Google Agenda', () => {
  test('Deve pedir acesso offline, incremental e só aos eventos', () => {
    const url = new URL(client.authorizationUrl({ state: 'nonce', codeVerifier: 'verifier' }));

    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      scope: CALENDAR_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state: 'nonce',
      code_challenge_method: 'S256',
      redirect_uri: 'http://localhost:3001/api/v1/teacher/calendar/callback',
    });
  });

  test('Não deve montar a URL sem credenciais do Google', () => {
    const unconfigured = new GoogleApiCalendarClient(mock<AppConfig>({ google: null }));

    expect(() => unconfigured.authorizationUrl({ state: 's', codeVerifier: 'v' })).toThrow(
      expect.objectContaining({ code: 'GOOGLE_UNAVAILABLE' }),
    );
  });

  test('Deve devolver o refresh token e os escopos concedidos', async () => {
    const getToken = jest
      .spyOn(auth.OAuth2.prototype, 'getToken')
      .mockResolvedValue({ tokens: { refresh_token: 'r', scope: 'a b' } } as never);

    const grant = await client.exchange({ code: 'code', codeVerifier: 'verifier' });

    expect(grant).toEqual({ refreshToken: 'r', scopes: ['a', 'b'] });
    expect(getToken).toHaveBeenCalledWith({ code: 'code', codeVerifier: 'verifier' });
    getToken.mockRestore();
  });
});

describe('Eventos do Google Agenda', () => {
  test('Deve criar o evento com o id dado e devolver o link do Meet', async () => {
    events.insert.mockResolvedValue({ data: { hangoutLink: 'https://meet.google.com/x' } });

    const saved = await client.saveEvent(access, { ...event, withMeet: true });

    expect(saved).toEqual({ meetUrl: 'https://meet.google.com/x' });
    expect(events.insert).toHaveBeenCalledWith({
      calendarId: 'primary',
      conferenceDataVersion: 1,
      requestBody: expect.objectContaining({
        id: 'abc123',
        start: { dateTime: '2027-01-18T13:00:00.000Z' },
        end: { dateTime: '2027-01-18T14:00:00.000Z' },
        conferenceData: {
          createRequest: { requestId: 'abc123', conferenceSolutionKey: { type: 'hangoutsMeet' } },
        },
      }),
    });
  });

  test('Deve atualizar o evento quando o id já existe', async () => {
    events.insert.mockRejectedValue(apiError(409));

    await client.saveEvent(access, event);

    expect(events.patch).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'abc123',
        requestBody: expect.objectContaining({ status: 'confirmed' }),
      }),
    );
    expect(events.patch.mock.calls[0]?.[0].requestBody).not.toHaveProperty('conferenceData');
  });

  test.each([404, 410])('Deve tratar como apagado o evento que responde %i', async (status) => {
    events.delete.mockRejectedValue(apiError(status));

    await expect(client.deleteEvent(access, 'abc123')).resolves.toBeUndefined();
  });

  test.each([
    ['401', apiError(401)],
    ['invalid_grant', apiError(400, 'invalid_grant')],
  ])('Deve acusar o acesso recusado por %s', async (_name, error) => {
    events.insert.mockRejectedValue(error);
    events.delete.mockRejectedValue(error);

    await expect(client.saveEvent(access, event)).rejects.toThrow(CalendarAuthError);
    await expect(client.deleteEvent(access, 'abc123')).rejects.toThrow(CalendarAuthError);
  });

  test('Não deve confundir outra falha com acesso recusado', async () => {
    const error = apiError(500);
    events.insert.mockRejectedValue(error);
    events.delete.mockRejectedValue(error);

    await expect(client.saveEvent(access, event)).rejects.toBe(error);
    await expect(client.deleteEvent(access, 'abc123')).rejects.toBe(error);
  });
});
