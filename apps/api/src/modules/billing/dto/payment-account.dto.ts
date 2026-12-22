import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNormalizable, normalizeWith } from '../../../common/validation';
import { normalizeCpf } from '../../students';
import { PAYMENT_ACCOUNT_STATUSES } from '../entities/teacher-payment-account.entity';
import type { PaymentAccountStatus } from '../entities/teacher-payment-account.entity';

export class CreatePaymentAccountDto {
  @ApiProperty({ description: "The teacher's CPF. Sent to the gateway and not stored." })
  @Transform(normalizeWith(normalizeCpf))
  @IsNormalizable(normalizeCpf, { message: 'taxId must be a valid CPF' })
  taxId!: string;
}

export class PaymentAccountDto {
  @ApiProperty({ example: 'fake' })
  gateway!: string;

  @ApiProperty({
    description: 'False while payments through the platform cannot be offered to anyone',
  })
  available!: boolean;

  @ApiProperty({
    type: String,
    enum: PAYMENT_ACCOUNT_STATUSES,
    nullable: true,
    description: 'Null when there is no account, which only happens while unavailable',
  })
  status!: PaymentAccountStatus | null;

  @ApiProperty({ description: 'Whether new platform charges get a payment link' })
  platformPaymentsEnabled!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Where to finish the onboarding. Only in the answer that creates the account.',
  })
  onboardingUrl!: string | null;
}
