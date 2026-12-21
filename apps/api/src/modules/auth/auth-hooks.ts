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

  async contributeToMe(userId: string): Promise<Partial<MeDto>> {
    const parts = await Promise.all(
      this.meContributors.map((contributor) => contributor.contribute(userId)),
    );
    return Object.assign({}, ...parts);
  }
}
