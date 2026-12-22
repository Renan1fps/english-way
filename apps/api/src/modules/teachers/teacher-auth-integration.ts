import { Injectable, OnModuleInit } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { AuthHooks } from '../auth';
import type { MeContributor, UserRegisteredHandler } from '../auth';
import type { TeacherSummaryDto } from './dto/teacher-profile.dto';
import { TeachersService } from './teachers.service';

type RegisteredUser = Parameters<UserRegisteredHandler['handle']>[0];

/** Every self sign-up becomes a teacher, and `/auth/me` tells who is one. */
@Injectable()
export class TeacherAuthIntegration implements UserRegisteredHandler, MeContributor, OnModuleInit {
  constructor(
    private readonly hooks: AuthHooks,
    private readonly teachers: TeachersService,
  ) {}

  onModuleInit(): void {
    this.hooks.onUserRegistered(this);
    this.hooks.addMeContributor(this);
  }

  handle({ id, name }: RegisteredUser, manager: EntityManager): Promise<void> {
    return this.teachers.createWithTrial({ userId: id, displayName: name }, manager);
  }

  async contribute(userId: string): Promise<{ teacher: TeacherSummaryDto | null }> {
    const profile = await this.teachers.findByUserId(userId);
    if (!profile) return { teacher: null };
    const { id, displayName, timezone, trialEndsAt } = profile;
    const { subscriptionStatus, subscriptionPlan } = profile;
    const plan = { subscriptionStatus, subscriptionPlan };
    return { teacher: { id, displayName, timezone, ...plan, trialEndsAt } };
  }
}
