import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { PolicyOverrideDto } from './dto/policy-override.dto';
import { DefaultPolicyDto, StudentPolicyDto } from './dto/policy-response.dto';
import { PolicyDto } from './dto/policy.dto';
import { PoliciesService } from './policies.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
@Controller('teacher')
export class PoliciesController {
  constructor(private readonly policies: PoliciesService) {}

  @Get('policy')
  @ApiOkResponse({ type: DefaultPolicyDto })
  readDefault(@CurrentTeacher() { teacherId }: TeacherContext): Promise<DefaultPolicyDto> {
    return this.policies.getDefault(teacherId);
  }

  @Put('policy')
  @ApiOkResponse({ type: DefaultPolicyDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED, POLICY_INVALID' })
  saveDefault(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() body: PolicyDto,
  ): Promise<DefaultPolicyDto> {
    return this.policies.saveDefault(teacherId, body);
  }

  @Get('students/:id/policy')
  @ApiOkResponse({ type: StudentPolicyDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  readForStudent(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<StudentPolicyDto> {
    return this.policies.getForStudent({ teacherId, studentId });
  }

  @Put('students/:id/policy')
  @ApiOkResponse({ type: StudentPolicyDto, description: 'Replaces the whole override' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED, POLICY_INVALID' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  saveOverride(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
    @Body() body: PolicyOverrideDto,
  ): Promise<StudentPolicyDto> {
    return this.policies.saveOverride({ teacherId, studentId }, body);
  }

  @Delete('students/:id/policy')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  removeOverride(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<void> {
    return this.policies.removeOverride({ teacherId, studentId });
  }
}
