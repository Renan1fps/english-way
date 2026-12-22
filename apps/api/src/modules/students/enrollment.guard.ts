import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { EnrollmentRequest } from './current-enrollment.decorator';
import { EnrollmentsService } from './enrollments.service';

/**
 * For `/student/enrollments/:sid/**`, after the global session guard. Modules that use it must
 * import StudentsModule.
 */
@Injectable()
export class EnrollmentGuard implements CanActivate {
  constructor(private readonly enrollments: EnrollmentsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & EnrollmentRequest>();
    const userId = request.user?.userId ?? '';
    const studentId = String(request.params.sid ?? '');
    request.enrollment = await this.enrollments.resolve(userId, studentId);
    return true;
  }
}
