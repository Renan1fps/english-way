import { Injectable, SetMetadata } from '@nestjs/common';
import type { TeacherProfileDto } from './dto/teacher-profile.dto';

/** What a policy may know about the request, and the one thing it may add to the response. */
export type TeacherAccessRequest = {
  method: string;
  setHeader(name: string, value: string): void;
};

/** Decides whether a teacher may use the teacher endpoints. Throw to deny. */
export interface TeacherAccessPolicy {
  assertAccess(teacher: TeacherProfileDto, request: TeacherAccessRequest): void | Promise<void>;
}

export const SKIP_ACCESS_POLICY = Symbol('skip-access-policy');

/** For the endpoints a teacher needs to get access back. TeacherGuard still requires a teacher. */
export const SkipAccessPolicy = () => SetMetadata(SKIP_ACCESS_POLICY, true);

/**
 * Where subscription gating plugs into TeacherGuard (task_21), so that this module does not import
 * the subscriptions one. Register from `onModuleInit`. Until then every teacher has access.
 */
@Injectable()
export class TeacherAccess {
  private policy: TeacherAccessPolicy = { assertAccess: () => undefined };

  use(policy: TeacherAccessPolicy): void {
    this.policy = policy;
  }

  async assertAccess(teacher: TeacherProfileDto, request: TeacherAccessRequest): Promise<void> {
    await this.policy.assertAccess(teacher, request);
  }
}
