import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUrl, IsUUID, MaxLength } from 'class-validator';
import { trim } from '../../../common/validation';
import { MATERIAL_KINDS } from '../entities/material.entity';
import type { MaterialKind } from '../entities/material.entity';

const MAX_TITLE_LENGTH = 200;
const MAX_URL_LENGTH = 2000;
const MAX_KEY_LENGTH = 500;

export class CreateMaterialDto {
  @ApiProperty({ enum: MATERIAL_KINDS })
  @IsIn(MATERIAL_KINDS)
  kind!: MaterialKind;

  @ApiProperty({ maxLength: MAX_TITLE_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_TITLE_LENGTH)
  title!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: "The material is then the lesson's student's",
  })
  @IsOptional()
  @IsUUID()
  lessonId?: string;

  @ApiPropertyOptional({ description: 'Required for files, from the upload-url response' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_KEY_LENGTH)
  storageKey?: string;

  @ApiPropertyOptional({ description: 'Required for links, https only' })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(MAX_URL_LENGTH)
  url?: string;
}
