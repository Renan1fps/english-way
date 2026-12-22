import { ApiProperty } from '@nestjs/swagger';
import { MATERIAL_KINDS } from '../entities/material.entity';
import type { Material, MaterialKind } from '../entities/material.entity';

/** What a student sees. */
export class StudentMaterialDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: MATERIAL_KINDS })
  kind!: MaterialKind;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  lessonId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Links only' })
  url!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Files only' })
  mime!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Files only' })
  sizeBytes!: number | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class MaterialDto extends StudentMaterialDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  studentId!: string | null;
}

export function toStudentMaterialDto(material: Material): StudentMaterialDto {
  const { id, kind, title, lessonId, url, mime, sizeBytes, createdAt } = material;
  return { id, kind, title, lessonId, url, mime, sizeBytes, createdAt };
}

export function toMaterialDto(material: Material): MaterialDto {
  return { ...toStudentMaterialDto(material), studentId: material.studentId };
}
