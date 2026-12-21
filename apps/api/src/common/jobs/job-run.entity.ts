import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../db';

@Entity('job_runs')
export class JobRun extends BaseEntity {
  @Column({ type: 'text', unique: true })
  key!: string;

  /** Null when the key was claimed outside a job. */
  @Column({ type: 'text', nullable: true })
  job!: string | null;

  @Column({ type: 'timestamptz' })
  startedAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  result!: unknown;
}
