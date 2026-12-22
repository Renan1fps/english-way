import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { trim } from '../../../common/validation';
import { STUDENT_STATUSES } from '../entities/student.entity';
import type { StudentStatus } from '../entities/student.entity';

const SEARCH_MAX_LENGTH = 120;

export class ListStudentsDto {
  @ApiPropertyOptional({ enum: STUDENT_STATUSES })
  @IsOptional()
  @IsIn(STUDENT_STATUSES)
  status?: StudentStatus;

  @ApiPropertyOptional({ description: 'Part of the name or email' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  q?: string;
}
