import { ApiProperty } from '@nestjs/swagger';
import { PLAN_IDS } from '../domain/plans';
import type { PlanId } from '../domain/plans';
import { SUBSCRIPTION_STATUSES } from '../entities/teacher.entity';
import type { SubscriptionStatus } from '../entities/teacher.entity';

/** The `teacher` part of `/auth/me`. */
export class TeacherSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  displayName!: string;

  @ApiProperty()
  timezone!: string;

  @ApiProperty({ enum: SUBSCRIPTION_STATUSES })
  subscriptionStatus!: SubscriptionStatus;

  @ApiProperty({ enum: PLAN_IDS, nullable: true, description: 'Null until subscribing' })
  subscriptionPlan!: PlanId | null;

  @ApiProperty({ type: String, format: 'date-time' })
  trialEndsAt!: Date;
}

export class TeacherProfileDto extends TeacherSummaryDto {
  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;
}
