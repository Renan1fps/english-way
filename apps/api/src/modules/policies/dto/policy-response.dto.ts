import { ApiProperty } from '@nestjs/swagger';
import { PolicyOverrideDto } from './policy-override.dto';
import { PolicyDto } from './policy.dto';

export class DefaultPolicyDto extends PolicyDto {
  @ApiProperty({ description: 'false: the teacher has not saved a policy yet' })
  isConfigured!: boolean;

  @ApiProperty({ type: [String], description: 'Consequences of the policy, in Portuguese' })
  explanations!: string[];
}

export class StudentPolicyDto {
  @ApiProperty({ type: PolicyOverrideDto, nullable: true })
  override!: PolicyOverrideDto | null;

  @ApiProperty({ type: PolicyDto })
  effective!: PolicyDto;

  @ApiProperty({ type: [String], description: 'Consequences of the effective policy' })
  explanations!: string[];
}
