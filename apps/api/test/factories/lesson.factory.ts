import type { DataSource, DeepPartial } from 'typeorm';
import { Lesson } from '../../src/modules/scheduling/entities/lesson.entity';

type Owner = { teacherId: string; studentId: string };

export async function createLesson(dataSource: DataSource, overrides: DeepPartial<Lesson> & Owner) {
  const repository = dataSource.getRepository(Lesson);
  return repository.save(
    repository.create({
      startsAt: new Date('2027-01-18T13:00:00Z'),
      durationMin: 60,
      ...overrides,
    }),
  );
}
