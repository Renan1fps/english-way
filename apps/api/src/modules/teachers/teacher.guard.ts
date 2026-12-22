import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ProblemException } from '../../common/errors';
import type { TeacherRequest } from './current-teacher.decorator';
import { TeacherAccess } from './teacher-access';
import { TeachersService } from './teachers.service';

/** Runs after the global session guard. Modules that use it must import TeachersModule. */
@Injectable()
export class TeacherGuard implements CanActivate {
  constructor(
    private readonly teachers: TeachersService,
    private readonly access: TeacherAccess,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TeacherRequest>();
    const userId = request.user?.userId;
    const teacher = userId ? await this.teachers.findByUserId(userId) : null;
    if (!userId || !teacher) {
      throw new ProblemException(HttpStatus.FORBIDDEN, 'NOT_A_TEACHER', 'Teachers only');
    }
    await this.access.assertAccess(teacher);
    request.teacher = { teacherId: teacher.id, userId, timezone: teacher.timezone };
    return true;
  }
}
