import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';
import { trim } from './trim';

export class ForgotPasswordDto {
  @ApiProperty({ format: 'email' })
  @Transform(trim)
  @IsEmail()
  email!: string;
}
