import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { PLAN_INTERVALS } from '../../../common/config';
import type { SubscriptionPlan } from '../../../common/config';
import { SUBSCRIPTION_STATUSES } from '../../teachers';
import type { SubscriptionStatus } from '../../teachers';

export class SubscriptionPlanDto {
  @ApiProperty({ example: 'mensal' })
  id!: string;

  @ApiProperty({ description: 'BRL cents' })
  priceCents!: number;

  @ApiProperty({ enum: PLAN_INTERVALS })
  interval!: SubscriptionPlan['interval'];
}

export class SubscriptionDto {
  @ApiProperty({ enum: SUBSCRIPTION_STATUSES })
  status!: SubscriptionStatus;

  @ApiProperty({ type: String, nullable: true, description: 'Null until the first subscription' })
  plan!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  trialEndsAt!: Date;

  @ApiProperty({ description: 'Zero once the status is no longer `trialing`' })
  daysLeftInTrial!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  currentPeriodEnd!: Date | null;

  @ApiProperty({ description: 'False while there is no provider that can take the payment' })
  checkoutAvailable!: boolean;

  @ApiProperty({ type: [SubscriptionPlanDto] })
  plans!: SubscriptionPlanDto[];
}

export class CreateCheckoutDto {
  @ApiProperty({ example: 'mensal' })
  @IsString()
  @IsNotEmpty()
  planId!: string;
}

export class CheckoutDto {
  @ApiProperty({ description: "Where to pay, at the provider of TeacherHub's own account" })
  checkoutUrl!: string;
}
