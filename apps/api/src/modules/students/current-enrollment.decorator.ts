import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../common/auth';

export type EnrollmentContext = {
  studentId: string;
  teacherId: string;
  userId: string;
  teacherTimezone: string;
};

/** The request after EnrollmentGuard ran. */
export type EnrollmentRequest = AuthenticatedRequest & { enrollment?: EnrollmentContext };

export const CurrentEnrollment = createParamDecorator(
  (_data: unknown, context: ExecutionContext): EnrollmentContext | undefined =>
    context.switchToHttp().getRequest<EnrollmentRequest>().enrollment,
);
