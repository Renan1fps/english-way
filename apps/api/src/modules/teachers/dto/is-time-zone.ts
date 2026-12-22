import { ValidateBy } from 'class-validator';
import { IANAZone } from 'luxon';

export function IsTimeZone(): PropertyDecorator {
  return ValidateBy({
    name: 'isTimeZone',
    validator: {
      validate: (value) => typeof value === 'string' && IANAZone.isValidZone(value),
      defaultMessage: () => '$property must be an IANA time zone',
    },
  });
}
