import { Check, Column, Entity, ForeignKey, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';

export type CalendarConnectionStatus = 'active' | 'broken';

@Entity('calendar_connections')
@Unique('calendar_connections_teacher_id_key', ['teacherId'])
@Check('calendar_connections_status_check', `"status" IN ('active', 'broken')`)
export class CalendarConnection extends BaseEntity {
  @ForeignKey('Teacher', { name: 'calendar_connections_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Column({ type: 'text' })
  refreshTokenEncrypted!: string;

  @Column({ type: 'text', default: 'primary' })
  calendarId!: string;

  @Column({ type: 'text', default: 'active' })
  status!: CalendarConnectionStatus;

  @Column({ type: 'boolean', default: false })
  createMeetLinks!: boolean;

  @Column({ type: 'text', nullable: true })
  lastError!: string | null;
}
