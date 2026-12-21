import type { AppConfig } from '../config';
import { CryptoService } from './crypto.service';

function createService(keyByte = 1): CryptoService {
  // A plain object: a mocked Buffer is not accepted as a key.
  return new CryptoService({ encryptionKey: Buffer.alloc(32, keyByte) } as AppConfig);
}

function flipFirstByte(value: string): string {
  const bytes = Buffer.from(value, 'base64url');
  bytes.writeUInt8(bytes.readUInt8(0) ^ 1, 0);
  return bytes.toString('base64url');
}

test.each(['123.456.789-09', '', 'ação çedilha 🚀'])(
  'Deve recuperar o valor cifrado "%s"',
  (plain) => {
    const service = createService();
    const encrypted = service.encrypt(plain);
    expect(encrypted).toMatch(/^v1:[\w-]{16}:[\w-]{22}:[\w-]*$/);
    expect(service.decrypt(encrypted)).toBe(plain);
  },
);

test('Deve gerar um resultado diferente a cada cifragem', () => {
  const service = createService();
  expect(service.encrypt('segredo')).not.toBe(service.encrypt('segredo'));
});

test.each([
  ['o vetor de inicialização', 1],
  ['a etiqueta de autenticação', 2],
  ['os dados', 3],
])('Não deve decifrar quando %s foi adulterado', (_case, index) => {
  const service = createService();
  const parts = service.encrypt('segredo').split(':');
  parts[index] = flipFirstByte(parts[index] ?? '');
  expect(() => service.decrypt(parts.join(':'))).toThrow();
});

test('Não deve aceitar uma etiqueta de autenticação truncada', () => {
  const service = createService();
  const [version, iv, tag = '', data] = service.encrypt('segredo').split(':');
  const shortTag = Buffer.from(tag, 'base64url').subarray(0, 4).toString('base64url');
  expect(() => service.decrypt([version, iv, shortTag, data].join(':'))).toThrow();
});

test.each(['', 'segredo', 'v2:a:b:c', 'v1:a:b', 'v1:a:b:c:d'])(
  'Não deve aceitar o formato "%s"',
  (value) => {
    expect(() => createService().decrypt(value)).toThrow('Unsupported ciphertext format');
  },
);

test('Não deve decifrar com outra chave', () => {
  const encrypted = createService(1).encrypt('segredo');
  expect(() => createService(2).decrypt(encrypted)).toThrow();
});

test('Deve calcular o SHA-256 em hexadecimal', () => {
  expect(createService().sha256('abc')).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});

test.each([
  [undefined, 32],
  [16, 16],
])('Deve gerar um token aleatório em base64url (%s bytes)', (bytes, expected) => {
  const service = createService();
  const token = service.randomToken(bytes);
  expect(token).toMatch(/^[\w-]+$/);
  expect(Buffer.from(token, 'base64url')).toHaveLength(expected);
  expect(service.randomToken(bytes)).not.toBe(token);
});
