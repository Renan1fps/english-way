import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength } from 'class-validator';
import { IfSent, trim } from '../../../common/validation';

const CURSOR_MAX_LENGTH = 200;
const SEARCH_MAX_LENGTH = 120;

export const LESSON_SCOPES = ['upcoming', 'past'] as const;

export type LessonScope = (typeof LESSON_SCOPES)[number];

export class CursorQueryDto {
  @ApiPropertyOptional({ description: 'nextCursor of the previous page' })
  @IfSent()
  @IsString()
  @MaxLength(CURSOR_MAX_LENGTH)
  cursor?: string;
}

export class StudentLessonsQueryDto extends CursorQueryDto {
  @ApiProperty({ enum: LESSON_SCOPES })
  @IsIn(LESSON_SCOPES)
  scope!: LessonScope;
}

export class VocabularyQueryDto extends CursorQueryDto {
  @ApiPropertyOptional({ description: 'Part of the word or of its correction' })
  @IfSent()
  @Transform(trim)
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  q?: string;
}
