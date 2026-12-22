import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class CreateInviteDto {
  @ApiPropertyOptional({ description: 'Also email the invite link to the student' })
  @IsOptional()
  @IsBoolean()
  sendEmail?: boolean;
}

export class InviteDto {
  @ApiProperty({ format: 'uri', description: '`${APP_URL}/convite/<token>`' })
  inviteUrl!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  expiresAt!: Date;

  @ApiProperty()
  whatsappText!: string;

  @ApiProperty({ format: 'uri' })
  whatsappUrl!: string;

  @ApiProperty({ description: 'Google sign-in is configured' })
  googleEnabled!: boolean;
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

  @ApiProperty({ description: 'Google sign-in is configured' })
  googleEnabled!: boolean;
}
