import { maskInviteTokens, maskInviteTokensDeep, maskRequest } from './mask-invite-tokens';

test.each([
  ['/api/v1/auth/invites/s3cr3t_-x', '/api/v1/auth/invites/[REDACTED]'],
  ['/api/v1/auth/invites/s3cr3t/accept', '/api/v1/auth/invites/[REDACTED]/accept'],
  ['https://app.test/convite/s3cr3t?x=1', 'https://app.test/convite/[REDACTED]?x=1'],
  ['/entrar?next=%2Fconvite%2Fs3cr3t', '/entrar?next=%2Fconvite%2F[REDACTED]'],
  ['/api/v1/auth/google?invite=s3cr3t&next=/a', '/api/v1/auth/google?invite=[REDACTED]&next=/a'],
  ['/api/v1/teacher/students/abc/invite', '/api/v1/teacher/students/abc/invite'],
  [
    '/api/v1/webhooks/subscriptions/abacatepay?webhookSecret=s3cr3t',
    '/api/v1/webhooks/subscriptions/abacatepay?webhookSecret=[REDACTED]',
  ],
])('Deve mascarar %s', (text, masked) => {
  expect(maskInviteTokens(text)).toBe(masked);
});

test('Deve mascarar todas as strings de um evento', () => {
  const event = { request: { url: '/convite/s3cr3t' }, breadcrumbs: [{ to: '/convite/other' }] };
  expect(maskInviteTokensDeep(event)).toEqual({
    request: { url: '/convite/[REDACTED]' },
    breadcrumbs: [{ to: '/convite/[REDACTED]' }],
  });
});

test('Deve mascarar a requisição, inclusive a query, e descartar os params', () => {
  const request = {
    url: '/api/v1/auth/google?invite=s3cr3t',
    query: { invite: 's3cr3t', next: '/convite/s3cr3t' },
    params: { path: ['auth', 'invites', 's3cr3t'] },
    headers: { referer: 'https://app.test/convite/s3cr3t' },
  };
  const logged = maskRequest(request);
  expect(JSON.stringify(logged)).not.toContain('s3cr3t');
  expect(logged).not.toHaveProperty('params');
});
