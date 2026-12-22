import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Redirect,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiFoundResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPaymentRequiredResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, RequiresFeature, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { CreateMaterialDto } from './dto/create-material.dto';
import { ListMaterialsDto } from './dto/list-materials.dto';
import { MaterialDto } from './dto/material.dto';
import { CreateUploadUrlDto, UploadUrlDto } from './dto/upload-url.dto';
import { MaterialsService } from './materials.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiPaymentRequiredResponse({ description: 'PLAN_FEATURE_REQUIRED, SUBSCRIPTION_REQUIRED' })
@UseGuards(TeacherGuard)
@Controller('teacher/materials')
export class MaterialsController {
  constructor(private readonly materials: MaterialsService) {}

  @Post('upload-url')
  @RequiresFeature('materials')
  @ApiCreatedResponse({ type: UploadUrlDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED, FILE_TYPE_NOT_ALLOWED' })
  @ApiServiceUnavailableResponse({ description: 'STORAGE_NOT_CONFIGURED' })
  createUploadUrl(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() body: CreateUploadUrlDto,
  ): Promise<UploadUrlDto> {
    return this.materials.createUploadUrl(teacherId, body);
  }

  @Post()
  @RequiresFeature('materials')
  @ApiCreatedResponse({ type: MaterialDto })
  @ApiBadRequestResponse({
    description: 'VALIDATION_FAILED, UPLOAD_NOT_FOUND, LESSON_STUDENT_MISMATCH',
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'UPLOAD_ALREADY_USED' })
  create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() body: CreateMaterialDto,
  ): Promise<MaterialDto> {
    return this.materials.create(teacherId, body);
  }

  @Get()
  @ApiOkResponse({ type: [MaterialDto], description: 'Newest first' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  list(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Query() query: ListMaterialsDto,
  ): Promise<MaterialDto[]> {
    return this.materials.list(teacherId, query);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  remove(@CurrentTeacher() { teacherId }: TeacherContext, @Param('id') id: string): Promise<void> {
    return this.materials.remove(teacherId, id);
  }

  @Get(':id/download')
  @Redirect()
  @ApiFoundResponse({ description: 'Redirects to the link, or to a 10 minute file URL' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  async download(@CurrentTeacher() { teacherId }: TeacherContext, @Param('id') id: string) {
    return { url: await this.materials.downloadUrl(teacherId, id), statusCode: HttpStatus.FOUND };
  }
}
