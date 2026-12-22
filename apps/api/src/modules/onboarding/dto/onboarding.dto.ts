import { ApiProperty } from '@nestjs/swagger';

export class OnboardingDto {
  @ApiProperty({ description: 'There is an active contract' })
  hasContracts!: boolean;

  @ApiProperty({ description: 'A student was invited to the student area' })
  hasInvites!: boolean;
}
