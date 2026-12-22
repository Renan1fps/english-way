import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import type { CalendarConnectionStatus } from '../entities/calendar-connection.entity';

export class CalendarDto {
  @ApiProperty()
  connected!: boolean;

  @ApiProperty({
    enum: ['active', 'broken'],
    nullable: true,
    description: 'broken: Google refused the access and the teacher has to connect again',
  })
  status!: CalendarConnectionStatus | null;

  @ApiProperty()
  createMeetLinks!: boolean;
}

export class UpdateCalendarDto {
  @ApiProperty()
  @IsBoolean()
  createMeetLinks!: boolean;
}
