import { Column, Entity, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';

/** Product metrics of one day (PRD Success Metrics). Ratios are null without a denominator. */
@Entity('daily_metrics')
@Unique('daily_metrics_day_key', ['day'])
export class DailyMetric extends BaseEntity {
  @Column({ type: 'date' })
  day!: string;

  @Column({ type: 'int' })
  weeklyActiveTeachers!: number;

  @Column({ type: 'int' })
  payingTeachers!: number;

  @Column({ type: 'int' })
  monthlyActiveStudents!: number;

  @Column({ type: 'int' })
  studentsWithAccount!: number;

  @Column({ type: 'int' })
  completedLessons!: number;

  @Column({ type: 'int' })
  loggedLessons!: number;

  @Column({ type: 'double precision', nullable: true })
  logRatio!: number | null;

  @Column({ type: 'double precision', nullable: true })
  medianMinutesToLog!: number | null;

  @Column({ type: 'int' })
  paidCharges!: number;

  @Column({ type: 'int' })
  platformPaidCharges!: number;

  @Column({ type: 'double precision', nullable: true })
  platformPaidShare!: number | null;

  @Column({ type: 'int' })
  endedTrials!: number;

  @Column({ type: 'int' })
  convertedTrials!: number;

  @Column({ type: 'double precision', nullable: true })
  trialConversion!: number | null;
}
