import { randomUUID } from 'node:crypto';
import type { DataSource, DeepPartial } from 'typeorm';
import { User } from '../../src/modules/auth/entities/user.entity';
import { PasswordHasher } from '../../src/modules/auth/password-hasher';

export const FACTORY_PASSWORD = 'correct horse battery';

/** A user who can sign in with FACTORY_PASSWORD. Pass `passwordHash: null` for a Google account. */
export async function createUser(dataSource: DataSource, overrides: DeepPartial<User> = {}) {
  const repository = dataSource.getRepository(User);
  const passwordHash = await new PasswordHasher().hash(FACTORY_PASSWORD);
  return repository.save(
    repository.create({
      email: `${randomUUID()}@example.com`,
      name: 'Marina Duarte',
      passwordHash,
      ...overrides,
    }),
  );
}
