import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Matches, Max, Min } from 'class-validator';
import { MINUTES_PER_DAY, START_TIME_PATTERN } from '../domain/slots';
import type { WeeklySlot } from '../domain/slots';

export const MAX_SLOTS = 50;

export class SlotDto {
  @ApiProperty({ minimum: 1, maximum: 7, description: 'ISO weekday: 1 is Monday' })
  @IsInt()
  @Min(1)
  @Max(7)
  weekday!: WeeklySlot['weekday'];

  @ApiProperty({ example: '18:30', description: "Wall clock in the teacher's timezone" })
  @Matches(START_TIME_PATTERN, { message: 'start must be a HH:mm time' })
  start!: string;

  @ApiProperty({ minimum: 1, maximum: MINUTES_PER_DAY })
  @IsInt()
  @Min(1)
  @Max(MINUTES_PER_DAY)
  durationMin!: number;
}
