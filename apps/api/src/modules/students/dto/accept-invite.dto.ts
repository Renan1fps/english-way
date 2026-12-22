import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { trimToNull } from '../../../common/validation';
import { NAME_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../../auth';

export class AcceptInviteDto {
  @ApiPropertyOptional({
    minLength: PASSWORD_MIN_LENGTH,
    format: 'password',
    description: 'Required when the request creates the account',
  })
  @IsOptional()
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  password?: string;

  @ApiPropertyOptional({
    maxLength: NAME_MAX_LENGTH,
    description: 'Name of the new account. Defaults to the student name.',
  })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  name?: string | null;
}
