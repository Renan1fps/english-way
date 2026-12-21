import { mock } from 'jest-mock-extended';
import type { Repository, UpdateQueryBuilder } from 'typeorm';
import { FixedClock } from '../../common/clock';
import type { AuthToken } from './entities/auth-token.entity';
import { hashToken } from './secret-token';
import { TokensService } from './tokens.service';

// Expired, used and wrong-kind tokens are decided by the UPDATE itself, so those cases run
// against PostgreSQL in test/auth/auth-service.int-spec.ts.

function setup(updatedRows: object[] = []) {
  const builder = mock<UpdateQueryBuilder<AuthToken>>();
  builder.update.mockReturnValue(builder);
  builder.set.mockReturnValue(builder);
  builder.where.mockReturnValue(builder);
  builder.returning.mockReturnValue(builder);
  builder.execute.mockResolvedValue({ raw: updatedRows, generatedMaps: [] });
  const repository = mock<Repository<AuthToken>>();
  repository.createQueryBuilder.mockReturnValue(builder as never);
  const clock = new FixedClock('2027-01-15T12:00:00Z');
  return { repository, service: new TokensService(repository, clock) };
}

test('Deve guardar apenas o hash do token, com a validade contada pelo relógio', async () => {
  const { service, repository } = setup();
  const token = await service.issue('email_verify', { userId: 'user-1', ttl: 60_000 });
  expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  expect(repository.insert).toHaveBeenCalledWith({
    kind: 'email_verify',
    tokenHash: hashToken(token),
    userId: 'user-1',
    studentId: null,
    expiresAt: new Date('2027-01-15T12:01:00Z'),
  });
  expect(JSON.stringify(repository.insert.mock.calls)).not.toContain(token);
});

test('Deve devolver o sujeito do token consumido', async () => {
  const { service } = setup([{ user_id: null, student_id: 'student-1' }]);
  const consumed = await service.consume('invite', 'raw-token');
  expect(consumed).toEqual({ userId: null, studentId: 'student-1' });
});

test('Não deve consumir um token quando nenhuma linha é atualizada', async () => {
  const { service } = setup([]);
  await expect(service.consume('invite', 'raw-token')).rejects.toMatchObject({
    code: 'TOKEN_INVALID',
  });
});
