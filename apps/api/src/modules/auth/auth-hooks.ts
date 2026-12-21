import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { MeDto } from './dto/me.dto';
import type { UserSummary } from './users.service';

/**
 * Runs when someone signs up on their own (task_06 creates the teacher and starts the trial).
 * Write through `manager`: a rejection rolls the new user back.
 */
export interface UserRegisteredHandler {
  handle(user: UserSummary, manager: EntityManager): Promise<void>;
}

/**
 * Accepts the invite a person arrived with when signing in with Google (task_07). Write through
 * `manager`: a rejection fails the sign-in and rolls back a newly created user.
 */
export interface InviteAcceptor {
  accept(userId: string, inviteToken: string, manager: EntityManager): Promise<void>;
}

/** Adds the parts of `/auth/me` owned by another module (teacher, enrollments). */
export interface MeContributor {
  contribute(userId: string): Promise<Partial<MeDto>>;
}

/**
 * Where other modules plug into authentication, so that auth imports none of them. Register from
 * `onModuleInit`. With nothing registered, every hook is a no-op.
 */
@Injectable()
export class AuthHooks {
  private readonly registeredHandlers: UserRegisteredHandler[] = [];
  private readonly meContributors: MeContributor[] = [];

  private inviteAcceptor?: InviteAcceptor;

  setInviteAcceptor(acceptor: InviteAcceptor): void {
    this.inviteAcceptor = acceptor;
  }

  onUserRegistered(handler: UserRegisteredHandler): void {
    this.registeredHandlers.push(handler);
  }

  addMeContributor(contributor: MeContributor): void {
    this.meContributors.push(contributor);
  }

  async userRegistered(user: UserSummary, manager: EntityManager): Promise<void> {
    for (const handler of this.registeredHandlers) {
      await handler.handle(user, manager);
    }
  }

  async acceptInvite(userId: string, inviteToken: string, manager: EntityManager): Promise<void> {
    await this.inviteAcceptor?.accept(userId, inviteToken, manager);
  }

  async contributeToMe(userId: string): Promise<Partial<MeDto>> {
    const parts = await Promise.all(
      this.meContributors.map((contributor) => contributor.contribute(userId)),
    );
    return Object.assign({}, ...parts);
  }
}
