import { Injectable } from '@nestjs/common';
import type { TeacherProfileDto } from './dto/teacher-profile.dto';

/** Decides whether a teacher may use the teacher endpoints. Throw to deny. */
export interface TeacherAccessPolicy {
  assertAccess(teacher: TeacherProfileDto): void | Promise<void>;
}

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

  async assertAccess(teacher: TeacherProfileDto): Promise<void> {
    await this.policy.assertAccess(teacher);
  }
}
