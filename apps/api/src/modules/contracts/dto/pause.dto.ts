import { ApiProperty } from '@nestjs/swagger';
import { IsCalendarDate } from './validators';

export class CreatePauseDto {
  @ApiProperty({ format: 'date' })
  @IsCalendarDate()
  fromDate!: string;

  @ApiProperty({ format: 'date', description: 'Inclusive' })
  @IsCalendarDate()
  untilDate!: string;
}
