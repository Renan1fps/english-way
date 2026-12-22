import { PartialType } from '@nestjs/swagger';
import { PolicyDto } from './policy.dto';

// An absent field inherits the default. `null` stays under validation, so that only
// `packCreditExpiryDays` accepts it.
export class PolicyOverrideDto extends PartialType(PolicyDto, { skipNullProperties: false }) {}
