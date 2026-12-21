import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { trim } from './trim';

export class LoginDto {
  @ApiProperty({ format: 'email' })
  @Transform(trim)
  @IsEmail()
  email!: string;

  @ApiProperty({ format: 'password' })
  @IsString()
  @IsNotEmpty()
  password!: string;
}
