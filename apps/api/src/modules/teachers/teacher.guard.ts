import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ProblemException } from '../../common/errors';
import type { TeacherRequest } from './current-teacher.decorator';
import { hasFeature } from './domain/entitlements';
import type { PlanFeature } from './domain/plans';
import type { TeacherProfileDto } from './dto/teacher-profile.dto';
import { planErrors } from './plan-errors';
import { REQUIRED_FEATURE } from './requires-feature.decorator';
import { SKIP_ACCESS_POLICY, TeacherAccess } from './teacher-access';
import { TeachersService } from './teachers.service';

/** Runs after the global session guard. Modules that use it must import TeachersModule. */
@Injectable()
export class TeacherGuard implements CanActivate {
  constructor(
    private readonly teachers: TeachersService,
    private readonly access: TeacherAccess,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TeacherRequest>();
    const userId = request.user?.userId;
    const teacher = userId ? await this.teachers.findByUserId(userId) : null;
    if (!userId || !teacher) {
      throw new ProblemException(HttpStatus.FORBIDDEN, 'NOT_A_TEACHER', 'Teachers only');
    }
    await this.applyAccessPolicy(context, teacher);
    this.assertFeature(context, teacher);
    request.teacher = { teacherId: teacher.id, userId, timezone: teacher.timezone };
    return true;
  }

  private assertFeature(context: ExecutionContext, teacher: TeacherProfileDto) {
    const targets = [context.getHandler(), context.getClass()];
    const feature = this.reflector.getAllAndOverride<PlanFeature>(REQUIRED_FEATURE, targets);
    if (feature && !hasFeature(teacher, feature)) throw planErrors.featureRequired();
  }

  private async applyAccessPolicy(context: ExecutionContext, teacher: TeacherProfileDto) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(SKIP_ACCESS_POLICY, targets)) return;
    const http = context.switchToHttp();
    const { method } = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const setHeader = (name: string, value: string) => void response.setHeader(name, value);
    await this.access.assertAccess(teacher, { method, setHeader });
  }
}
