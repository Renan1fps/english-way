import { ApiProperty } from '@nestjs/swagger';
import { CEFR_LEVELS, STUDENT_STATUSES } from '../entities/student.entity';
import type { CefrLevel, StudentStatus } from '../entities/student.entity';

export class EnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ format: 'uuid' })
  teacherId!: string;

  @ApiProperty()
  teacherName!: string;

  @ApiProperty({ example: 'America/Sao_Paulo', description: 'IANA zone the dates are shown in' })
  teacherTimezone!: string;

  @ApiProperty({ enum: STUDENT_STATUSES })
  status!: StudentStatus;

  @ApiProperty({ enum: CEFR_LEVELS, nullable: true })
  cefrLevel!: CefrLevel | null;
}
