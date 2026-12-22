import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, Matches, Max, Min, ValidateNested } from 'class-validator';
import { WINDOW_END_PATTERN, WINDOW_START_PATTERN } from '../domain/availability';
import type { Weekday } from '../domain/recurrence';

const MAX_WINDOWS = 100;

export class AvailabilityWindowDto {
  @ApiProperty({ minimum: 1, maximum: 7, description: 'ISO weekday: 1 is Monday' })
  @IsInt()
  @Min(1)
  @Max(7)
  weekday!: Weekday;

  @ApiProperty({ example: '08:00', description: "Wall clock in the teacher's timezone" })
  @Matches(WINDOW_START_PATTERN, { message: 'startTime must be a HH:mm time' })
  startTime!: string;

  @ApiProperty({ example: '12:00', description: '24:00 is the end of the day' })
  @Matches(WINDOW_END_PATTERN, { message: 'endTime must be a HH:mm time or 24:00' })
  endTime!: string;
}

export class AvailabilityDto {
  @ApiProperty({ type: [AvailabilityWindowDto] })
  @IsArray()
  @ArrayMaxSize(MAX_WINDOWS)
  @ValidateNested({ each: true })
  @Type(() => AvailabilityWindowDto)
  windows!: AvailabilityWindowDto[];
}
