import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import type { CreateLevelDto, LevelDto } from './dto/level.dto';
import { LevelHistory } from './entities/level-history.entity';
import { Student } from './entities/student.entity';

type StudentRef = { teacherId: string; studentId: string };

function toDto({ id, cefrLevel, assessedOn, note }: LevelHistory): LevelDto {
  return { id, cefrLevel, assessedOn, note };
}

@Injectable()
export class LevelsService {
  constructor(private readonly dataSource: DataSource) {}

  /** Records an assessment, which also becomes the student's current level. */
  add(ref: StudentRef, input: CreateLevelDto): Promise<LevelDto> {
    return runInTransaction(this.dataSource, (manager) => this.record(manager, ref, input));
  }

  async list({ teacherId, studentId }: StudentRef): Promise<LevelDto[]> {
    await this.students(this.dataSource.manager).findOneOrFail(teacherId, studentId);
    const levels = await this.levels(this.dataSource.manager).find(teacherId, {
      where: { studentId },
      order: { assessedOn: 'DESC', createdAt: 'DESC' },
    });
    return levels.map(toDto);
  }

  private async record(
    manager: EntityManager,
    { teacherId, studentId }: StudentRef,
    input: CreateLevelDto,
  ): Promise<LevelDto> {
    const students = this.students(manager);
    const student = await students.findOneOrFail(teacherId, studentId);
    await students.save(teacherId, Object.assign(student, { cefrLevel: input.cefrLevel }));
    const { cefrLevel, assessedOn, note = null } = input;
    const entry = { studentId, cefrLevel, assessedOn, note };
    return toDto(await this.levels(manager).save(teacherId, entry));
  }

  private students(manager: EntityManager): TenantRepository<Student> {
    return new TenantRepository(manager.getRepository(Student));
  }

  private levels(manager: EntityManager): TenantRepository<LevelHistory> {
    return new TenantRepository(manager.getRepository(LevelHistory));
  }
}
