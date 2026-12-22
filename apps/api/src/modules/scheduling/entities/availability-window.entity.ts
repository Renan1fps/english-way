import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { Weekday } from '../domain/recurrence';

@Entity('availability_windows')
@Check('availability_windows_weekday_check', `"weekday" BETWEEN 1 AND 7`)
@Check('availability_windows_times_check', `"end_time" > "start_time"`)
export class AvailabilityWindowRecord extends BaseEntity {
  @Index('availability_windows_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'availability_windows_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Column({ type: 'int' })
  weekday!: Weekday;

  /** Wall clock in the teacher's timezone; PostgreSQL returns it as HH:mm:ss. */
  @Column({ type: 'time' })
  startTime!: string;

  /** May be 24:00, the end of the day. */
  @Column({ type: 'time' })
  endTime!: string;
}
