import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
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
} from '@nestjs/swagger';
import { SESSION_COOKIE } from '../../common/auth';
import { CurrentTeacher, TeacherGuard } from '../teachers';
import type { TeacherContext } from '../teachers';
import { CreateStudentDto } from './dto/create-student.dto';
import { CreateLevelDto, LevelDto } from './dto/level.dto';
import { ListStudentsDto } from './dto/list-students.dto';
import { StudentDto } from './dto/student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { LevelsService } from './levels.service';
import { StudentsService } from './students.service';

@ApiTags('teacher')
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
@ApiForbiddenResponse({ description: 'NOT_A_TEACHER' })
@UseGuards(TeacherGuard)
@Controller('teacher/students')
export class StudentsController {
  constructor(
    private readonly students: StudentsService,
    private readonly levels: LevelsService,
  ) {}

  @Get()
  @ApiOkResponse({ type: [StudentDto], description: 'Ordered by name' })
  list(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Query() query: ListStudentsDto,
  ): Promise<StudentDto[]> {
    return this.students.list(teacherId, query);
  }

  @Post()
  @ApiCreatedResponse({ type: StudentDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'STUDENT_EMAIL_TAKEN' })
  @ApiPaymentRequiredResponse({ description: 'STUDENT_LIMIT_REACHED, SUBSCRIPTION_REQUIRED' })
  create(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Body() body: CreateStudentDto,
  ): Promise<StudentDto> {
    return this.students.create(teacherId, body);
  }

  @Get(':id')
  @ApiOkResponse({ type: StudentDto })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  read(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
  ): Promise<StudentDto> {
    return this.students.get(teacherId, id);
  }

  @Patch(':id')
  @ApiOkResponse({ type: StudentDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'STUDENT_EMAIL_TAKEN' })
  @ApiPaymentRequiredResponse({ description: 'STUDENT_LIMIT_REACHED, SUBSCRIPTION_REQUIRED' })
  update(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') id: string,
    @Body() body: UpdateStudentDto,
  ): Promise<StudentDto> {
    return this.students.update(teacherId, id, body);
  }

  @Post(':id/levels')
  @ApiCreatedResponse({ type: LevelDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  addLevel(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
    @Body() body: CreateLevelDto,
  ): Promise<LevelDto> {
    return this.levels.add({ teacherId, studentId }, body);
  }

  @Get(':id/levels')
  @ApiOkResponse({ type: [LevelDto], description: 'Most recent assessment first' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  listLevels(
    @CurrentTeacher() { teacherId }: TeacherContext,
    @Param('id') studentId: string,
  ): Promise<LevelDto[]> {
    return this.levels.list({ teacherId, studentId });
  }
}
