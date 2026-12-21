import { Column, Entity, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/db';

@Entity('users')
@Unique('users_email_key', ['email'])
@Unique('users_google_sub_key', ['googleSub'])
export class User extends BaseEntity {
  @Column({ type: 'citext' })
  email!: string;

  @Column({ type: 'text', nullable: true })
  passwordHash!: string | null;

  @Column({ type: 'text', nullable: true })
  googleSub!: string | null;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'timestamptz', nullable: true })
  emailVerifiedAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastSeenAt!: Date | null;
}
