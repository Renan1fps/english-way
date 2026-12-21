import { createHash } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import type { AppConfig } from '../../../common/config';
import { GoogleOidcClient } from './google-oidc.client';

const credentials = {
  clientId: 'client-id',
  clientSecret: 'client-secret',
  redirectUri: 'http://localhost:3001/api/v1/auth/google/callback',
};
const request = { code: 'code', codeVerifier: 'verifier', nonce: 'nonce' };
const payload = {
  sub: 'google-1',
  email: 'ana@example.com',
  email_verified: true,
  name: 'Ana',
  nonce: 'nonce',
};

const client = new GoogleOidcClient({ google: { ...credentials } } as AppConfig);

function answerWith(claims: object, idToken: string | null = 'id-token') {
  jest
    .spyOn(OAuth2Client.prototype, 'getToken')
    .mockImplementation(async () => ({ tokens: { id_token: idToken }, res: null }));
  return jest
    .spyOn(OAuth2Client.prototype, 'verifyIdToken')
    .mockImplementation(async () => ({ getPayload: () => claims }));
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('Deve pedir só openid, email e profile, com PKCE, state e nonce', () => {
  const url = new URL(
    client.authorizationUrl({ state: 'state', nonce: 'nonce', codeVerifier: 'verifier' }),
  );
  expect(url.origin).toBe('https://accounts.google.com');
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    scope: 'openid email profile',
    state: 'state',
    nonce: 'nonce',
    code_challenge: createHash('sha256').update('verifier').digest('base64url'),
    code_challenge_method: 'S256',
    client_id: credentials.clientId,
    redirect_uri: credentials.redirectUri,
    response_type: 'code',
  });
});

test('Deve devolver a identidade de um id_token verificado para este cliente', async () => {
  const verify = answerWith(payload);
  expect(await client.exchange(request)).toEqual({
    sub: 'google-1',
    email: 'ana@example.com',
    name: 'Ana',
    emailVerified: true,
  });
  expect(OAuth2Client.prototype.getToken).toHaveBeenCalledWith({
    code: 'code',
    codeVerifier: 'verifier',
  });
  expect(verify).toHaveBeenCalledWith({ idToken: 'id-token', audience: credentials.clientId });
});

test.each([
  ['de outro nonce', { ...payload, nonce: 'other' }, 'id-token'],
  ['sem email', { ...payload, email: undefined }, 'id-token'],
  ['ausente', payload, null],
])('Não deve aceitar um id_token %s', async (_case, claims, idToken) => {
  answerWith(claims, idToken);
  await expect(client.exchange(request)).rejects.toThrow('id_token');
});

test('Não deve falar com o Google sem credenciais', () => {
  const unconfigured = new GoogleOidcClient({ google: null } as AppConfig);
  expect(() =>
    unconfigured.authorizationUrl({ state: 's', nonce: 'n', codeVerifier: 'v' }),
  ).toThrow('GOOGLE_UNAVAILABLE');
});
