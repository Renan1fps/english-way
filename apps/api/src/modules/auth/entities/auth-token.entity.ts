import { Check, Column, Entity, ForeignKey, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';
import { User } from './user.entity';

export const AUTH_TOKEN_KINDS = ['invite', 'password_reset', 'email_verify'] as const;

export type AuthTokenKind = (typeof AUTH_TOKEN_KINDS)[number];

@Entity('auth_tokens')
@Unique('auth_tokens_token_hash_key', ['tokenHash'])
@Check('auth_tokens_kind_check', `"kind" IN ('invite', 'password_reset', 'email_verify')`)
export class AuthToken extends BaseEntity {
  @ForeignKey(() => User, { name: 'auth_tokens_user_id_fkey', onDelete: 'CASCADE' })
  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ type: 'text' })
  kind!: AuthTokenKind;

  @Column({ type: 'text' })
  tokenHash!: string;

  // The foreign key arrives with the students table (task_06/07).
  @Column({ type: 'uuid', nullable: true })
  studentId!: string | null;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt!: Date | null;
}
