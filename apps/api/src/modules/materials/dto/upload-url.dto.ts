import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from 'class-validator';
import { MAX_FILE_SIZE_BYTES } from '../domain/file-rules';

const MAX_INPUT_LENGTH = 255;

export class CreateUploadUrlDto {
  @ApiProperty({ example: 'lesson-1.pdf', maxLength: MAX_INPUT_LENGTH })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_INPUT_LENGTH)
  filename!: string;

  @ApiProperty({
    example: 'application/pdf',
    description: 'PDF, png, jpeg, webp, gif, mp3, mp4, ogg, wav or webm audio, docx or pptx',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_INPUT_LENGTH)
  mime!: string;

  @ApiProperty({ description: 'In bytes', minimum: 1, maximum: MAX_FILE_SIZE_BYTES })
  @IsInt()
  @Min(1)
  @Max(MAX_FILE_SIZE_BYTES)
  size!: number;
}

export class UploadUrlDto {
  @ApiProperty({ description: 'PUT the file here within 10 minutes' })
  uploadUrl!: string;

  @ApiProperty()
  storageKey!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Headers to send with the PUT',
  })
  headers!: Record<string, string>;
}
