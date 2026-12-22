import { AuthService } from '../../src/modules/auth';
import { createStudent } from '../factories/student.factory';
import { createUser } from '../factories/user.factory';
import { createAuthApp } from './auth-app';
import type { AuthApp } from './auth-app';

const TTL = 60_000;

let context: AuthApp;
let auth: AuthService;

beforeAll(async () => {
  context = await createAuthApp();
  auth = context.app.get(AuthService);
});

beforeEach(async () => {
  await context.reset();
});

afterAll(async () => {
  await context.app.close();
});

describe('Tokens de uso único', () => {
  const invalid = { code: 'TOKEN_INVALID', status: 400 };

  test('Deve consumir o token uma única vez e devolver o seu sujeito', async () => {
    const { id } = await createUser(context.dataSource);
    const token = await auth.issueToken('password_reset', { userId: id, ttl: TTL });
    expect(await auth.consumeToken('password_reset', token)).toEqual({
      userId: id,
      studentId: null,
    });
    await expect(auth.consumeToken('password_reset', token)).rejects.toMatchObject(invalid);
    const [row] = await context.dataSource.query('SELECT used_at FROM auth_tokens');
    expect(row.used_at).toEqual(context.clock.now());
  });

  test('Deve aceitar um convite que ainda não tem usuário', async () => {
    const { id: studentId } = await createStudent(context.dataSource);
    const token = await auth.issueToken('invite', { studentId, ttl: TTL });
    expect(await auth.consumeToken('invite', token)).toEqual({ userId: null, studentId });
  });

  test('Não deve consumir um token expirado', async () => {
    const token = await auth.issueToken('invite', { ttl: TTL });
    context.clock.advance(TTL);
    await expect(auth.consumeToken('invite', token)).rejects.toMatchObject(invalid);
  });

  test('Não deve consumir um token de outro tipo, que continua válido para o seu', async () => {
    const token = await auth.issueToken('invite', { ttl: TTL });
    await expect(auth.consumeToken('password_reset', token)).rejects.toMatchObject(invalid);
    await expect(auth.consumeToken('invite', token)).resolves.toBeDefined();
  });

  test('Não deve consumir um token desconhecido', async () => {
    await expect(auth.consumeToken('invite', 'forged')).rejects.toMatchObject(invalid);
  });

  test('Não deve consumir o mesmo token duas vezes ao mesmo tempo', async () => {
    const token = await auth.issueToken('invite', { ttl: TTL });
    const results = await Promise.allSettled([
      auth.consumeToken('invite', token),
      auth.consumeToken('invite', token),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
  });
});

describe('Usuários e sessões para outros módulos', () => {
  test('Deve criar um usuário com senha sem devolver o hash', async () => {
    const created = await auth.createUserWithPassword({
      email: 'aluno@example.com',
      name: 'Aluno',
      password: 'correct horse',
    });
    expect(await auth.findUserById(created.id)).toEqual({
      id: created.id,
      email: 'aluno@example.com',
      name: 'Aluno',
      emailVerified: false,
    });
    expect(context.mailer.sent).toEqual([]);
  });

  test('Não deve encontrar um usuário inexistente, nem sem um id', async () => {
    await createUser(context.dataSource);
    expect(await auth.findUserById('')).toBeNull();
    expect(await auth.findUserById('0b8f8a52-1f0e-4c6e-9d6a-2f6f9a1d7c11')).toBeNull();
  });

  test('Não deve revogar sessões sem um id de usuário', async () => {
    await expect(auth.revokeAllSessions('')).rejects.toThrow('userId');
  });

  test('Deve revogar todas as sessões de um usuário, e só dele', async () => {
    const ana = await createUser(context.dataSource);
    const bia = await createUser(context.dataSource);
    await context.dataSource.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, 'a1', now()), ($1, 'a2', now()), ($2, 'b1', now())`,
      [ana.id, bia.id],
    );
    await auth.revokeAllSessions(ana.id);
    const rows = await context.dataSource.query(
      'SELECT token_hash, revoked_at IS NOT NULL AS revoked FROM sessions ORDER BY token_hash',
    );
    expect(rows).toEqual([
      { token_hash: 'a1', revoked: true },
      { token_hash: 'a2', revoked: true },
      { token_hash: 'b1', revoked: false },
    ]);
  });
});
