import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { ContractsService } from '../contracts';
import { InvitesService } from '../students';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { OnboardingDto } from './dto/onboarding.dto';

/** What the first steps checklist cannot tell from the lists the web already reads. */
@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
@Controller('teacher/onboarding')
export class OnboardingController {
  constructor(
    private readonly contracts: ContractsService,
    private readonly invites: InvitesService,
  ) {}

  @Get()
  @ApiOkResponse({ type: OnboardingDto })
  async read(@CurrentTeacher() { teacherId }: TeacherContext): Promise<OnboardingDto> {
    const contracts = await this.contracts.getActiveContracts(teacherId);
    const hasInvites = await this.invites.hasInvited(teacherId);
    return { hasContracts: contracts.length > 0, hasInvites };
  }
}
