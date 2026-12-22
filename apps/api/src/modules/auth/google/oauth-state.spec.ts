import { readState, signState } from './oauth-state';

const secret = 's'.repeat(32);
const now = new Date('2027-01-15T12:00:00Z');
const state = {
  nonce: 'nonce',
  codeVerifier: 'verifier',
  expiresAt: now.getTime() + 1000,
  next: '/app',
};

test('Deve ler o estado que assinou', () => {
  expect(readState(signState(state, secret), { secret, now })).toEqual(state);
});

test('Não deve aceitar o estado expirado', () => {
  const later = new Date(state.expiresAt);
  expect(readState(signState(state, secret), { secret, now: later })).toBeNull();
});

test('Não deve aceitar o conteúdo trocado sob a mesma assinatura', () => {
  const [, signature] = signState(state, secret).split('.');
  const [body] = signState({ ...state, next: '/aluno' }, secret).split('.');
  expect(readState(`${body}.${signature}`, { secret, now })).toBeNull();
});

test.each(['', 'abc', 'abc.def', signState(state, 'x'.repeat(32))])(
  'Não deve aceitar o cookie %j',
  (cookie) => {
    expect(readState(cookie, { secret, now })).toBeNull();
  },
);

test('Não deve aceitar o cookie de outro fluxo assinado com o mesmo segredo', () => {
  const other = signState(state, secret, 'google-calendar-state');
  expect(readState(other, { secret, now })).toBeNull();
  expect(readState(signState(state, secret), { secret, now, purpose: 'other' })).toBeNull();
  expect(readState(other, { secret, now, purpose: 'google-calendar-state' })).toEqual(state);
});
