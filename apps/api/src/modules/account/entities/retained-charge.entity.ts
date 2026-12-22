import { Check, Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import type { ChargeKind } from '../../billing';

/**
 * A payment of a deleted teacher, kept for accounting and disputes. It holds no name, description
 * or id of a person, so it is no longer personal data.
 */
@Entity('retained_charges')
@Index('retained_charges_purge_after_idx', ['purgeAfter'])
@Check('retained_charges_amount_cents_check', `"amount_cents" > 0`)
export class RetainedCharge extends BaseEntity {
  @Column({ type: 'text' })
  kind!: ChargeKind;

  @Column({ type: 'int' })
  amountCents!: number;

  @Column({ type: 'date' })
  dueOn!: string;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  paidVia!: string | null;

  @Column({ type: 'date' })
  purgeAfter!: string;
}
