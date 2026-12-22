import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { CurrentUser, SESSION_COOKIE } from '../../common/auth';
import type { AuthUser } from '../../common/auth';
import { EnrollmentDto } from './dto/enrollment.dto';
import { EnrollmentsService } from './enrollments.service';

@ApiTags('student')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@Controller('student/enrollments')
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Get()
  @ApiOkResponse({ type: [EnrollmentDto], description: 'One per teacher, oldest first' })
  list(@CurrentUser() { userId }: AuthUser): Promise<EnrollmentDto[]> {
    return this.enrollments.list(userId);
  }
}
