import type { DataSource, DeepPartial } from 'typeorm';
import { Student } from '../../src/modules/students/entities/student.entity';
import { createTeacher } from './teacher.factory';

/** A student and, unless `teacherId` is given, a teacher of its own. */
export async function createStudent(dataSource: DataSource, overrides: DeepPartial<Student> = {}) {
  const repository = dataSource.getRepository(Student);
  const teacherId = overrides.teacherId ?? (await createTeacher(dataSource)).id;
  return repository.save(repository.create({ name: 'Bruno Lima', ...overrides, teacherId }));
}
