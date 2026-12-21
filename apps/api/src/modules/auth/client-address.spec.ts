import type { Request } from 'express';
import { peerAddress, visitorAddress } from './client-address';

function requestFrom(ip: string | undefined, forwardedFor?: string): Request {
  return { ip, get: () => forwardedFor } as unknown as Request;
}

test.each([
  ['o primeiro endereço encaminhado', '203.0.113.7, 76.76.21.9', '203.0.113.7'],
  ['um endereço IPv6', '2001:db8::1', '2001:db8::1'],
  ['o do proxy quando não há cabeçalho', undefined, '76.76.21.9'],
  ['o do proxy quando o cabeçalho não é um IP', 'unknown, 76.76.21.9', '76.76.21.9'],
])('Deve identificar o visitante por %s', (_case, forwardedFor, expected) => {
  expect(visitorAddress(requestFrom('76.76.21.9', forwardedFor))).toBe(expected);
});

test('Deve ignorar o cabeçalho encaminhado ao identificar o endereço visto pelo proxy', () => {
  expect(peerAddress(requestFrom('76.76.21.9', '203.0.113.7'))).toBe('76.76.21.9');
});

test('Deve remover a zona de um endereço IPv6', () => {
  expect(visitorAddress(requestFrom('::1', 'fe80::1%eth0'))).toBe('fe80::1');
});

test.each([undefined, '', "'; DROP TABLE users; --"])(
  'Não deve aceitar "%s" como endereço',
  (ip) => {
    expect(visitorAddress(requestFrom(ip))).toBeNull();
  },
);
