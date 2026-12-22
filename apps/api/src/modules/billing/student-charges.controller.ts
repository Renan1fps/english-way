import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentEnrollment, EnrollmentGuard } from '../students';
import type { EnrollmentContext } from '../students';
import { ChargeViewsService } from './charge-views.service';
import { StudentChargeDto } from './dto/charge.dto';

@ApiTags('student')
@ApiCookieAuth(SESSION_COOKIE)
@ApiParam({ name: 'sid', format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@UseGuards(EnrollmentGuard)
@Controller('student/enrollments/:sid')
export class StudentChargesController {
  constructor(private readonly views: ChargeViewsService) {}

  @Get('charges')
  @ApiOkResponse({ type: [StudentChargeDto], description: 'Latest due date first' })
  list(@CurrentEnrollment() enrollment: EnrollmentContext): Promise<StudentChargeDto[]> {
    return this.views.forEnrollment(enrollment);
  }
}
