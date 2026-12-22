import { Controller, Get, HttpStatus, Param, Redirect, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiFoundResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentEnrollment, EnrollmentGuard } from '../students';
import type { EnrollmentContext } from '../students';
import { StudentMaterialDto } from './dto/material.dto';
import { MaterialsService } from './materials.service';

@ApiTags('student')
@ApiCookieAuth(SESSION_COOKIE)
@ApiParam({ name: 'sid', format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@UseGuards(EnrollmentGuard)
@Controller('student/enrollments/:sid/materials')
export class StudentMaterialsController {
  constructor(private readonly materials: MaterialsService) {}

  @Get()
  @ApiOkResponse({ type: [StudentMaterialDto], description: 'Newest first' })
  list(@CurrentEnrollment() enrollment: EnrollmentContext): Promise<StudentMaterialDto[]> {
    return this.materials.listForStudent(enrollment);
  }

  @Get(':id/download')
  @Redirect()
  @ApiFoundResponse({ description: 'Redirects to the link, or to a 10 minute file URL' })
  async download(@CurrentEnrollment() enrollment: EnrollmentContext, @Param('id') id: string) {
    const url = await this.materials.downloadUrlForStudent(enrollment, id);
    return { url, statusCode: HttpStatus.FOUND };
  }
}
