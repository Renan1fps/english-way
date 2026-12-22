import { Check, Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import { Contract } from './contract.entity';

@Entity('contract_pauses')
@Check('contract_pauses_dates_check', `"until_date" >= "from_date"`)
export class ContractPause extends BaseEntity {
  @Index('contract_pauses_teacher_id_idx')
  @ForeignKey('Teacher', { name: 'contract_pauses_teacher_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  teacherId!: string;

  @Index('contract_pauses_contract_id_idx')
  @ForeignKey(() => Contract, { name: 'contract_pauses_contract_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid' })
  contractId!: string;

  @Column({ type: 'date' })
  fromDate!: string;

  /** Inclusive. */
  @Column({ type: 'date' })
  untilDate!: string;
}
