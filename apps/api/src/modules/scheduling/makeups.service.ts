import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull, MoreThan } from 'typeorm';
import { Clock } from '../../common/clock';
import { lockForTransaction, runInTransaction } from '../../common/db';
import { TenantRepository } from '../../common/tenant';
import { StudentsService } from '../students';
import { TeachersService } from '../teachers';
import { monthKey } from '../policies';
import { Lesson } from './entities/lesson.entity';
import { MakeupCredit } from './entities/makeup-credit.entity';
import type { MakeupGrant } from './entities/makeup-credit.entity';
import { lessonErrors } from './lesson.errors';
import { lessonsLockKey } from './lessons-lock';

export type OpenMakeup = {
  id: string;
  expiresAt: Date;
  /** Null for a make-up the teacher gave by hand. */
  sourceLessonStartsAt: Date | null;
  grantedBy: MakeupGrant;
};

export type StudentRef = { teacherId: string; studentId: string };

/** The make-up credits of a teacher's students. Another teacher's data behaves as missing. */
@Injectable()
export class MakeupsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly students: StudentsService,
    private readonly teachers: TeachersService,
    private readonly clock: Clock,
  ) {}

  /** Unused and not expired, the soonest to expire first. */
  async listOpen({ teacherId, studentId }: StudentRef): Promise<OpenMakeup[]> {
    await this.students.getForTeacher(teacherId, studentId);
    const { manager } = this.dataSource;
    const credits = await this.credits(manager).find(teacherId, {
      where: { studentId, usedByLessonId: IsNull(), expiresAt: MoreThan(this.clock.now()) },
      order: { expiresAt: 'ASC' },
    });
    const sources = await new TenantRepository(manager.getRepository(Lesson)).find(teacherId, {
      where: { id: In(credits.flatMap((credit) => credit.sourceLessonId ?? [])) },
    });
    return credits.map(({ id, expiresAt, sourceLessonId, grantedBy }) => {
      const source = sources.find((lesson) => lesson.id === sourceLessonId);
      return { id, expiresAt, grantedBy, sourceLessonStartsAt: source?.startsAt ?? null };
    });
  }

  /** A make-up the teacher gives by hand, outside the policy and its monthly allowance. */
  async grant({ teacherId, studentId }: StudentRef, expiresAt: Date): Promise<OpenMakeup> {
    await this.students.getForTeacher(teacherId, studentId);
    const now = this.clock.now();
    if (expiresAt <= now) {
      throw lessonErrors.invalid('expiresAt', 'expiresAt must be in the future');
    }
    const { id, grantedBy } = await this.credits(this.dataSource.manager).save(teacherId, {
      ...{ studentId, expiresAt, grantedBy: 'manual' },
      monthKey: monthKey(now, await this.teachers.getTimezone(teacherId)),
    });
    return { id, expiresAt, grantedBy, sourceLessonStartsAt: null };
  }

  remove(teacherId: string, id: string): Promise<void> {
    return runInTransaction(this.dataSource, async (manager) => {
      // The booking lock: a credit cannot be taken while it is being removed.
      await lockForTransaction(manager, lessonsLockKey(teacherId));
      const credit = await this.credits(manager).findOneOrFail(teacherId, id);
      if (credit.usedByLessonId) throw lessonErrors.makeupUsed();
      await this.credits(manager).delete(teacherId, id);
    });
  }

  private credits(manager: EntityManager): TenantRepository<MakeupCredit> {
    return new TenantRepository(manager.getRepository(MakeupCredit));
  }
}
