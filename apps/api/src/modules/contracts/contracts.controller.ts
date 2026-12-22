import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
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
import { ContractViewsService } from './contract-views.service';
import { ContractWritesService } from './contract-writes.service';
import { CreditsService } from './credits.service';
import { ContractDto, ContractPauseDto } from './dto/contract.dto';
import { CreateContractDto } from './dto/create-contract.dto';
import { CreditsDto } from './dto/credits.dto';
import { CreatePauseDto } from './dto/pause.dto';
import { UpdateContractDto } from './dto/update-contract.dto';
import { PausesService } from './pauses.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@ApiNotFoundResponse({ description: 'NOT_FOUND' })
@UseGuards(TeacherGuard)
@Controller('teacher')
export class ContractsController {
  constructor(
    private readonly views: ContractViewsService,
    private readonly writes: ContractWritesService,
    private readonly pauses: PausesService,
    private readonly credits: CreditsService,
  ) {}

  @Post('students/:id/contracts')
  @ApiCreatedResponse({ type: ContractDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'MONTHLY_CONTRACT_EXISTS, SLOT_UNAVAILABLE' })
  async create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
    @Body() body: CreateContractDto,
  ): Promise<ContractDto> {
    const contract = await this.writes.create({ teacherId, studentId }, body);
    return this.views.get(teacherId, contract.id);
  }

  @Get('students/:id/contracts')
  @ApiOkResponse({ type: [ContractDto], description: 'Newest first' })
  list(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<ContractDto[]> {
    return this.views.listForStudent(teacherId, studentId);
  }

  @Get('students/:id/credits')
  @ApiOkResponse({ type: CreditsDto })
  statement(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<CreditsDto> {
    return this.credits.getStatement(teacherId, studentId);
  }

  @Get('contracts/:id')
  @ApiOkResponse({ type: ContractDto })
  read(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
  ): Promise<ContractDto> {
    return this.views.get(teacherId, id);
  }

  @Patch('contracts/:id')
  @ApiOkResponse({ type: ContractDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'CONTRACT_NOT_ACTIVE, SLOT_UNAVAILABLE' })
  async update(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
    @Body() body: UpdateContractDto,
  ): Promise<ContractDto> {
    await this.writes.update(teacherId, id, body);
    return this.views.get(teacherId, id);
  }

  @Post('contracts/:id/pauses')
  @ApiCreatedResponse({ type: ContractPauseDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'CONTRACT_NOT_ACTIVE, PAUSE_OVERLAP' })
  addPause(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') contractId: string,
    @Body() body: CreatePauseDto,
  ): Promise<ContractPauseDto> {
    return this.pauses.add({ teacherId, contractId }, body);
  }

  @Delete('contracts/:id/pauses/:pauseId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: 'PAUSE_ALREADY_STARTED' })
  removePause(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') contractId: string,
    @Param('pauseId') pauseId: string,
  ): Promise<void> {
    return this.pauses.remove({ teacherId, contractId, pauseId });
  }
}
