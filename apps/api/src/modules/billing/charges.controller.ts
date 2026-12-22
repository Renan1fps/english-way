import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPaymentRequiredResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, RequiresFeature, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { ChargeViewsService } from './charge-views.service';
import { ChargeWritesService } from './charge-writes.service';
import {
  ChargeDto,
  ChargeListDto,
  CreateChargeDto,
  ListChargesDto,
  MarkPaidDto,
  PackPurchaseDto,
  PurchasePackDto,
  StudentBillingDto,
} from './dto/charge.dto';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
@ApiPaymentRequiredResponse({ description: 'PLAN_FEATURE_REQUIRED, SUBSCRIPTION_REQUIRED' })
@UseGuards(TeacherGuard)
@Controller('teacher')
export class ChargesController {
  constructor(
    private readonly views: ChargeViewsService,
    private readonly writes: ChargeWritesService,
  ) {}

  @Get('charges')
  @ApiOkResponse({ type: ChargeListDto })
  list(
    @CurrentTeacher() teacher: TeacherContext,
    @Query() query: ListChargesDto,
  ): Promise<ChargeListDto> {
    return this.views.list(teacher, query);
  }

  @Post('charges')
  @RequiresFeature('charges')
  @ApiCreatedResponse({ type: ChargeDto })
  async create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() body: CreateChargeDto,
  ): Promise<ChargeDto> {
    return this.views.one(teacherId, await this.writes.createOneOff(teacherId, body));
  }

  @Post('charges/:id/mark-paid')
  @RequiresFeature('charges')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ChargeDto })
  @ApiConflictResponse({ description: 'CHARGE_ALREADY_PAID, CHARGE_CANCELED' })
  async markPaid(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
    @Body() { paidAt }: MarkPaidDto,
  ): Promise<ChargeDto> {
    return this.views.one(teacherId, await this.writes.markPaid(teacherId, id, paidAt));
  }

  @Post('charges/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ChargeDto })
  @ApiConflictResponse({ description: 'CHARGE_ALREADY_PAID, CHARGE_CANCELED' })
  async cancel(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
  ): Promise<ChargeDto> {
    return this.views.one(teacherId, await this.writes.cancel(teacherId, id));
  }

  @Get('students/:id/billing')
  @ApiOkResponse({ type: StudentBillingDto })
  billing(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<StudentBillingDto> {
    return this.views.forProfile(teacherId, studentId);
  }

  @Post('contracts/:id/packs')
  @ApiCreatedResponse({ type: PackPurchaseDto })
  @ApiConflictResponse({ description: 'CONTRACT_NOT_ACTIVE, PACK_ALREADY_CHARGED' })
  @ApiUnprocessableEntityResponse({ description: 'CONTRACT_NOT_PACK' })
  async sellPack(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') contractId: string,
    @Body() { purchasedOn }: PurchasePackDto,
  ): Promise<PackPurchaseDto> {
    const request = { contractId, purchasedOn };
    const { charge, credits } = await this.writes.sellPack(teacherId, request);
    return { charge: charge && (await this.views.one(teacherId, charge)), credits };
  }
}
