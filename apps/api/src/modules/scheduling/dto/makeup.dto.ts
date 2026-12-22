import { ApiProperty } from '@nestjs/swagger';
import { IsCalendarDate, IsInstant } from '../../../common/validation';
import { MAKEUP_GRANTS } from '../entities/makeup-credit.entity';
import type { MakeupGrant } from '../entities/makeup-credit.entity';
import { LessonDto } from './lesson.dto';

export class MakeupDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  expiresAt!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null for a make-up the teacher gave by hand',
  })
  sourceLessonStartsAt!: Date | null;

  @ApiProperty({ enum: MAKEUP_GRANTS })
  grantedBy!: MakeupGrant;
}

export class GrantMakeupDto {
  @ApiProperty({ format: 'date-time' })
  @IsInstant()
  expiresAt!: string;
}

export class MakeupSlotsDto {
  @ApiProperty({ format: 'date', description: "First day, in the teacher's timezone" })
  @IsCalendarDate()
  from!: string;

  @ApiProperty({ format: 'date', description: 'Last day, included: at most 14 days' })
  @IsCalendarDate()
  to!: string;
}

export class MakeupSlotDto {
  @ApiProperty({ type: String, format: 'date-time' })
  startsAt!: Date;

  @ApiProperty()
  durationMin!: number;
}

export class BookMakeupDto {
  @ApiProperty({ format: 'date-time' })
  @IsInstant()
  startsAt!: string;
}

export class BookedMakeupDto {
  @ApiProperty({ type: LessonDto })
  lesson!: LessonDto;
}
