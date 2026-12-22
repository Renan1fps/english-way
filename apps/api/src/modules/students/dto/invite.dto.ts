import { ApiProperty } from '@nestjs/swagger';

export class InviteDto {
  @ApiProperty({ format: 'uri', description: '`${APP_URL}/convite/<token>`' })
  inviteUrl!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  expiresAt!: Date;

  @ApiProperty()
  whatsappText!: string;

  @ApiProperty({ format: 'uri' })
  whatsappUrl!: string;
}

export class InvitePreviewDto {
  @ApiProperty()
  teacherName!: string;

  @ApiProperty()
  studentName!: string;

  @ApiProperty({ type: String, format: 'email', nullable: true })
  email!: string | null;

  @ApiProperty({ description: 'A user with the student email already exists' })
  hasAccount!: boolean;
}
