import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiPaymentRequiredResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { ProblemException } from '../../common/errors';
import { CurrentTeacher, RequiresFeature, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { ImportResultDto } from './dto/import.dto';
import { ImportService } from './import.service';

/** The part of what multer hands over that is used here. */
type UploadedCsv = { mimetype: string; buffer: Buffer };

const MAX_FILE_BYTES = 1024 * 1024;
// Windows with Excel installed uploads a .csv as the second one.
const CSV_MIME_TYPES = ['text/csv', 'application/vnd.ms-excel'];

function csvContent(file: UploadedCsv | undefined): Buffer {
  if (!file) {
    throw new ProblemException(HttpStatus.BAD_REQUEST, 'CSV_FILE_REQUIRED', 'Send a "file" field');
  }
  if (!CSV_MIME_TYPES.includes(file.mimetype)) {
    throw new ProblemException(HttpStatus.BAD_REQUEST, 'CSV_INVALID_TYPE', 'Send a text/csv file');
  }
  return file.buffer;
}

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
@Controller('teacher/students/import')
export class ImportController {
  constructor(private readonly imports: ImportService) {}

  @Post()
  @RequiresFeature('csv_import')
  @ApiPaymentRequiredResponse({ description: 'PLAN_FEATURE_REQUIRED, SUBSCRIPTION_REQUIRED' })
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary', description: 'CSV up to 1 MB' } },
    },
  })
  @ApiOkResponse({ type: ImportResultDto })
  @ApiBadRequestResponse({
    description:
      'CSV_FILE_REQUIRED, CSV_INVALID_TYPE, CSV_INVALID, CSV_MISSING_NAME_COLUMN or CSV_TOO_MANY_ROWS',
  })
  @ApiPayloadTooLargeResponse({ description: 'PAYLOAD_TOO_LARGE' })
  import(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @UploadedFile() file?: UploadedCsv,
  ): Promise<ImportResultDto> {
    return this.imports.importCsv(teacherId, csvContent(file));
  }
}
