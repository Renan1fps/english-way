import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const IMPORT_STATUSES = ['created', 'skipped', 'failed'] as const;

export class ImportRowDto {
  @ApiProperty({ description: 'Spreadsheet row; the header is row 1' })
  row!: number;

  @ApiProperty({ enum: IMPORT_STATUSES })
  status!: (typeof IMPORT_STATUSES)[number];

  @ApiPropertyOptional({ format: 'uuid' })
  studentId?: string;

  @ApiPropertyOptional({ type: [String], description: 'In Portuguese' })
  errors?: string[];
}

export class ImportResultDto {
  @ApiProperty()
  created!: number;

  @ApiProperty()
  skipped!: number;

  @ApiProperty()
  failed!: number;

  @ApiProperty({ type: [ImportRowDto] })
  rows!: ImportRowDto[];
}
