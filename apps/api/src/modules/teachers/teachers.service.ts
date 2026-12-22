import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, LessThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { ProblemException } from '../../common/errors';
import { hasFeature } from './domain/entitlements';
import type { PlanFeature } from './domain/plans';
import type { TeacherProfileDto } from './dto/teacher-profile.dto';
import type { UpdateTeacherProfileDto } from './dto/update-teacher-profile.dto';
import { Teacher } from './entities/teacher.entity';
import type { SubscriptionStatus } from './entities/teacher.entity';

const DAY_MS = 24 * 60 * 60 * 1000;

export type NewTeacher = { userId: string; displayName: string };

export type TeacherSubscriptionState = Pick<
  Teacher,
  'subscriptionStatus' | 'subscriptionPlan' | 'trialEndsAt'
>;

function toProfile(teacher: Teacher): TeacherProfileDto {
  const { id, displayName, phone, timezone, trialEndsAt } = teacher;
  const { subscriptionStatus, subscriptionPlan } = teacher;
  return { id, displayName, phone, timezone, subscriptionStatus, subscriptionPlan, trialEndsAt };
}

@Injectable()
export class TeachersService {
  constructor(
    @InjectRepository(Teacher) private readonly teachers: Repository<Teacher>,
    private readonly clock: Clock,
    private readonly config: AppConfig,
  ) {}

  /** Creates the teacher and starts the trial, inside the sign-up transaction. */
  async createWithTrial(input: NewTeacher, manager: EntityManager): Promise<void> {
    const trialEndsAt = new Date(this.clock.now().getTime() + this.config.trialDays * DAY_MS);
    await manager.getRepository(Teacher).insert({ ...input, trialEndsAt });
  }

  async findByUserId(userId: string): Promise<TeacherProfileDto | null> {
    // TypeORM drops an empty condition, which would return somebody else.
    if (!userId) return null;
    const teacher = await this.teachers.findOneBy({ userId });
    return teacher && toProfile(teacher);
  }

  /** Pass `tx` when in a transaction, so that no second connection is taken while holding locks. */
  async getById(teacherId: string, tx?: EntityManager): Promise<TeacherProfileDto> {
    const teachers = tx ? tx.getRepository(Teacher) : this.teachers;
    const teacher = teacherId ? await teachers.findOneBy({ id: teacherId }) : null;
    if (!teacher) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    return toProfile(teacher);
  }

  async getTimezone(teacherId: string, tx?: EntityManager): Promise<string> {
    const { timezone } = await this.getById(teacherId, tx);
    return timezone;
  }

  /** Whether the teacher's charges may be collected through the platform. */
  async hasPlatformPayments(teacherId: string, tx?: EntityManager): Promise<boolean> {
    if (!teacherId) return false;
    const teachers = tx ? tx.getRepository(Teacher) : this.teachers;
    return teachers.existsBy({ id: teacherId, platformPaymentsEnabled: true });
  }

  async enablePlatformPayments(teacherId: string, tx: EntityManager): Promise<void> {
    await tx.getRepository(Teacher).update({ id: teacherId }, { platformPaymentsEnabled: true });
  }

  /** Teachers whose trial ended before `instant`, and all who are past due. */
  async findIdsDueForSubscriptionReview(instant: Date): Promise<string[]> {
    const due = await this.teachers.find({
      select: { id: true },
      where: [
        { subscriptionStatus: 'trialing', trialEndsAt: LessThan(instant) },
        { subscriptionStatus: 'past_due' },
      ],
    });
    return due.map((teacher) => teacher.id);
  }

  /** Holds the teacher's row until commit, so that changes of status happen one at a time. */
  async lockSubscriptionState(
    teacherId: string,
    tx: EntityManager,
  ): Promise<TeacherSubscriptionState | null> {
    if (!teacherId) return null;
    const lock = { mode: 'for_no_key_update' as const };
    return tx.getRepository(Teacher).findOne({ where: { id: teacherId }, lock });
  }

  async setSubscriptionStatus(
    teacherId: string,
    subscriptionStatus: SubscriptionStatus,
    tx: EntityManager,
  ): Promise<void> {
    await tx.getRepository(Teacher).update({ id: teacherId }, { subscriptionStatus });
  }

  async setSubscription(
    teacherId: string,
    subscription: Pick<Teacher, 'subscriptionStatus' | 'subscriptionPlan'>,
    tx: EntityManager,
  ): Promise<void> {
    await tx.getRepository(Teacher).update({ id: teacherId }, subscription);
  }

  /** Whether the teacher's plan includes the feature: background work asks before it runs. */
  async hasFeature(teacherId: string, feature: PlanFeature, tx?: EntityManager): Promise<boolean> {
    return hasFeature(await this.getById(teacherId, tx), feature);
  }

  /** Every table of the teacher's data references this row and is deleted with it. */
  async remove(teacherId: string, tx: EntityManager): Promise<void> {
    // TypeORM drops an empty condition, which would delete every teacher.
    if (!teacherId) throw new Error('remove requires a teacherId');
    await tx.getRepository(Teacher).delete({ id: teacherId });
  }

  async updateProfile(
    teacherId: string,
    changes: UpdateTeacherProfileDto,
  ): Promise<TeacherProfileDto> {
    const sent = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    );
    if (Object.keys(sent).length > 0) await this.teachers.update({ id: teacherId }, sent);
    return this.getById(teacherId);
  }
}
