import { ApiProperty } from '@nestjs/swagger';

export class RegisteredUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  emailVerified!: boolean;
}

/** `teacher` and `enrollments` are filled by the modules that own them (see MeContributor). */
export class MeDto extends RegisteredUserDto {
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  teacher!: object | null;

  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } })
  enrollments!: object[];
}
