import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { trim, trimToNull } from '../../../common/validation';
import { LOG_ITEM_KINDS } from '../domain/log-item';
import type { LogItemKind } from '../domain/log-item';

const SHORT_TEXT = 500;
const LONG_TEXT = 4000;
const MAX_ITEMS = 100;

const OptionalText = (maxLength: number) => (target: object, key: string) => {
  ApiPropertyOptional({ type: String, nullable: true, maxLength })(target, key);
  IsOptional()(target, key);
  Transform(trimToNull)(target, key);
  IsString()(target, key);
  MaxLength(maxLength)(target, key);
};

const OptionalFlag = () => (target: object, key: string) => {
  ApiPropertyOptional({ default: true })(target, key);
  IsOptional()(target, key);
  IsBoolean()(target, key);
};

export class SaveLogItemDto {
  @ApiProperty({ enum: LOG_ITEM_KINDS })
  @IsIn(LOG_ITEM_KINDS)
  kind!: LogItemKind;

  @ApiProperty({ maxLength: SHORT_TEXT })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(SHORT_TEXT)
  content!: string;

  @OptionalText(SHORT_TEXT)
  correction?: string | null;

  @OptionalFlag()
  shared?: boolean;
}

/** The whole log: a field that is left out is cleared. */
export class SaveLessonLogDto {
  @OptionalText(SHORT_TEXT)
  topic?: string | null;

  @OptionalText(LONG_TEXT)
  homework?: string | null;

  @OptionalFlag()
  homeworkShared?: boolean;

  @OptionalText(LONG_TEXT)
  notesPrivate?: string | null;

  @OptionalText(LONG_TEXT)
  notesShared?: string | null;

  @ApiProperty({ type: [SaveLogItemDto], maxItems: MAX_ITEMS, description: 'Replaces the items' })
  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => SaveLogItemDto)
  items!: SaveLogItemDto[];
}

export class LogItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: LOG_ITEM_KINDS })
  kind!: LogItemKind;

  @ApiProperty()
  content!: string;

  @ApiProperty({ type: String, nullable: true })
  correction!: string | null;

  @ApiProperty()
  shared!: boolean;
}

export class LessonLogDto {
  @ApiProperty({ format: 'uuid' })
  lessonId!: string;

  @ApiProperty({ type: String, nullable: true })
  topic!: string | null;

  @ApiProperty({ type: String, nullable: true })
  homework!: string | null;

  @ApiProperty()
  homeworkShared!: boolean;

  @ApiProperty({ type: String, nullable: true })
  notesPrivate!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notesShared!: string | null;

  @ApiProperty({ type: [LogItemDto] })
  items!: LogItemDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

export class SavedLessonLogDto extends LessonLogDto {
  @ApiProperty({
    enum: ['NO_CREDITS'],
    isArray: true,
    description: 'Raised when saving completes the lesson of a pack with no credit left',
  })
  warnings!: 'NO_CREDITS'[];
}
