import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentUser, SESSION_COOKIE } from '../../common/auth';
import type { AuthUser } from '../../common/auth';
import { CurrentTeacher, SkipAccessPolicy, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { CheckoutDto, CreateCheckoutDto, SubscriptionDto } from './dto/subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
// Never gated: this is how a canceled teacher comes back.
@SkipAccessPolicy()
@Controller('teacher/subscription')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  @ApiOkResponse({ type: SubscriptionDto })
  read(@CurrentTeacher() { teacherId }: TeacherContext): Promise<SubscriptionDto> {
    return this.subscriptions.get(teacherId);
  }

  @Post('cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SubscriptionDto, description: 'Valid until the paid period ends' })
  @ApiConflictResponse({ description: 'NO_ACTIVE_SUBSCRIPTION' })
  cancel(@CurrentTeacher() { teacherId }: TeacherContext): Promise<SubscriptionDto> {
    return this.subscriptions.cancel(teacherId);
  }

  @Post('checkout')
  @ApiCreatedResponse({ type: CheckoutDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'SUBSCRIPTION_ACTIVE' })
  @ApiUnprocessableEntityResponse({ description: 'PLAN_NOT_FOUND' })
  @ApiBadGatewayResponse({ description: 'PAYMENT_PROVIDER_UNAVAILABLE' })
  checkout(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @CurrentUser() { email }: AuthUser,
    @Body() { planId }: CreateCheckoutDto,
  ): Promise<CheckoutDto> {
    return this.subscriptions.checkout({ teacherId, email, planId });
  }
}
