import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentUser, SESSION_COOKIE } from '../../common/auth';
import type { AuthUser } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { CreatePaymentAccountDto, PaymentAccountDto } from './dto/payment-account.dto';
import { PaymentAccountsService } from './payment-accounts.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
@Controller('teacher/payments/account')
export class PaymentAccountsController {
  constructor(private readonly accounts: PaymentAccountsService) {}

  @Post()
  @ApiCreatedResponse({ type: PaymentAccountDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'PAYMENT_ACCOUNT_EXISTS' })
  @ApiUnprocessableEntityResponse({ description: 'PLATFORM_PAYMENTS_DISABLED' })
  @ApiServiceUnavailableResponse({ description: 'GATEWAY_UNAVAILABLE' })
  create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @CurrentUser() { email }: AuthUser,
    @Body() { taxId }: CreatePaymentAccountDto,
  ): Promise<PaymentAccountDto> {
    return this.accounts.create({ teacherId, email, taxId });
  }

  @Get()
  @ApiOkResponse({ type: PaymentAccountDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND: no account yet, while payments are available' })
  get(@CurrentTeacher() { teacherId }: TeacherContext): Promise<PaymentAccountDto> {
    return this.accounts.get(teacherId);
  }
}
