import { ApiProperty } from '@nestjs/swagger';
import { CEFR_LEVELS, STUDENT_STATUSES } from '../entities/student.entity';
import type { CefrLevel, StudentStatus } from '../entities/student.entity';

export class StudentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, format: 'email', nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'E.164' })
  phone!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '***.***.***-25' })
  taxId!: string | null;

  @ApiProperty({ enum: CEFR_LEVELS, nullable: true })
  cefrLevel!: CefrLevel | null;

  @ApiProperty({ type: String, nullable: true })
  goals!: string | null;

  @ApiProperty({ enum: STUDENT_STATUSES })
  status!: StudentStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}
