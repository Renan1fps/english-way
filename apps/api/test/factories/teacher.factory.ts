import type { DataSource, DeepPartial } from 'typeorm';
import { Teacher } from '../../src/modules/teachers/entities/teacher.entity';
import { createUser } from './user.factory';

/** A teacher and, unless `userId` is given, the user behind it. */
export async function createTeacher(dataSource: DataSource, overrides: DeepPartial<Teacher> = {}) {
  const repository = dataSource.getRepository(Teacher);
  const userId = overrides.userId ?? (await createUser(dataSource)).id;
  return repository.save(
    repository.create({
      displayName: 'Marina Duarte',
      trialEndsAt: new Date('2027-01-29T12:00:00Z'),
      ...overrides,
      userId,
    }),
  );
}
