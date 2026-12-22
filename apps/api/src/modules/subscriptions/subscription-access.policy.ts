import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import { ProblemException } from '../../common/errors';
import { TeacherAccess } from '../teachers';
import type { TeacherAccessPolicy, TeacherAccessRequest, TeacherProfileDto } from '../teachers';
import { decideAccess } from './domain/access';

export const SUBSCRIPTION_WARNING_HEADER = 'X-Subscription-Warning';

/** Gates the teacher endpoints by `teachers.subscription_status`. */
@Injectable()
export class SubscriptionAccessPolicy implements TeacherAccessPolicy, OnModuleInit {
  constructor(private readonly access: TeacherAccess) {}

  onModuleInit(): void {
    this.access.use(this);
  }

  assertAccess(
    { subscriptionStatus }: TeacherProfileDto,
    { method, setHeader }: TeacherAccessRequest,
  ): void {
    const decision = decideAccess(subscriptionStatus, method);
    if (decision === 'warn') setHeader(SUBSCRIPTION_WARNING_HEADER, subscriptionStatus);
    if (decision === 'deny') {
      throw new ProblemException(
        HttpStatus.PAYMENT_REQUIRED,
        'SUBSCRIPTION_REQUIRED',
        'Subscribe to make changes again',
      );
    }
  }
}
