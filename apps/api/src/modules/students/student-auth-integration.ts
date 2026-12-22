import { Injectable, OnModuleInit } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { AuthHooks } from '../auth';
import type { InviteAcceptor, MeContributor } from '../auth';
import type { EnrollmentDto } from './dto/enrollment.dto';
import { EnrollmentsService } from './enrollments.service';
import { InvitesService } from './invites.service';

/** Invites accepted through Google sign-in, and the enrollments in `/auth/me`. */
@Injectable()
export class StudentAuthIntegration implements InviteAcceptor, MeContributor, OnModuleInit {
  constructor(
    private readonly hooks: AuthHooks,
    private readonly invites: InvitesService,
    private readonly enrollments: EnrollmentsService,
  ) {}

  onModuleInit(): void {
    this.hooks.setInviteAcceptor(this);
    this.hooks.addMeContributor(this);
  }

  accept(userId: string, inviteToken: string, manager: EntityManager): Promise<void> {
    return this.invites.acceptAs(userId, inviteToken, manager);
  }

  async contribute(userId: string): Promise<{ enrollments: EnrollmentDto[] }> {
    return { enrollments: await this.enrollments.list(userId) };
  }
}
