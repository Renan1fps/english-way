import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../common/auth';

export type TeacherContext = { teacherId: string; userId: string; timezone: string };

/** The request after TeacherGuard ran. */
export type TeacherRequest = AuthenticatedRequest & { teacher?: TeacherContext };

export const CurrentTeacher = createParamDecorator(
  (_data: unknown, context: ExecutionContext): TeacherContext | undefined =>
    context.switchToHttp().getRequest<TeacherRequest>().teacher,
);
