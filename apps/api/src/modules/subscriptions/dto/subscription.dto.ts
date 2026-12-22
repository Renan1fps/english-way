import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { PLAN_FEATURES, PLAN_IDS, SUBSCRIPTION_STATUSES } from '../../teachers';
import type { PlanFeature, PlanId, SubscriptionStatus } from '../../teachers';

export class SubscriptionPlanDto {
  @ApiProperty({ enum: PLAN_IDS })
  id!: PlanId;

  @ApiProperty({ example: 'Profissional' })
  name!: string;

  @ApiProperty({ description: 'Monthly, in BRL cents' })
  priceCents!: number;

  @ApiProperty({ type: Number, nullable: true, description: 'Active students; null is unlimited' })
  studentLimit!: number | null;

  @ApiProperty({ enum: PLAN_FEATURES, isArray: true })
  features!: readonly PlanFeature[];
}

export class SubscriptionDto {
  @ApiProperty({ enum: SUBSCRIPTION_STATUSES })
  status!: SubscriptionStatus;

  @ApiProperty({ enum: PLAN_IDS, nullable: true, description: 'Null until subscribing' })
  plan!: PlanId | null;

  @ApiProperty({ type: String, format: 'date-time' })
  trialEndsAt!: Date;

  @ApiProperty({ description: 'Zero once the status is no longer `trialing`' })
  daysLeftInTrial!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  currentPeriodEnd!: Date | null;

  @ApiProperty({ description: 'Canceled, and valid until `currentPeriodEnd`' })
  cancelAtPeriodEnd!: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Active students allowed now; null is unlimited',
  })
  studentLimit!: number | null;

  @ApiProperty({ enum: PLAN_FEATURES, isArray: true, description: 'What may be used now' })
  features!: readonly PlanFeature[];

  @ApiProperty({ description: 'False while there is no provider that can take the payment' })
  checkoutAvailable!: boolean;

  @ApiProperty({ type: [SubscriptionPlanDto] })
  plans!: SubscriptionPlanDto[];
}

export class CreateCheckoutDto {
  @ApiProperty({ example: 'profissional' })
  @IsString()
  @IsNotEmpty()
  planId!: string;
}

export class CheckoutDto {
  @ApiProperty({ description: "Where to pay, at the provider of TeacherHub's own account" })
  checkoutUrl!: string;
}
