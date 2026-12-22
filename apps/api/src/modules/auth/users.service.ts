import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, QueryFailedError, Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { ProblemException } from '../../common/errors';
import { User } from './entities/user.entity';
import { PasswordHasher } from './password-hasher';

const UNIQUE_VIOLATION = '23505';
const EMAIL_CONSTRAINT = 'users_email_key';

export type NewPasswordUser = { email: string; name: string; password: string };

/** What the rest of the application may know about a user. */
export type UserSummary = { id: string; email: string; name: string; emailVerified: boolean };

export type NewGoogleUser = { email: string; name: string; googleSub: string };

type Credentials = { email: string; password: string };

function toSummary({ id, email, name, emailVerifiedAt }: User): UserSummary {
  return { id, email, name, emailVerified: Boolean(emailVerifiedAt) };
}

function isEmailTaken(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const { code, constraint } = error.driverError as { code?: string; constraint?: string };
  return code === UNIQUE_VIOLATION && constraint === EMAIL_CONSTRAINT;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwords: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async createWithPassword(input: NewPasswordUser, manager?: EntityManager): Promise<UserSummary> {
    const { email, name, password } = input;
    const passwordHash = await this.passwords.hash(password);
    return this.insert({ email, name, passwordHash, emailVerifiedAt: null }, manager);
  }

  /** A user with no password, whose email Google has already verified. */
  createFromGoogle(input: NewGoogleUser, manager: EntityManager): Promise<UserSummary> {
    const emailVerifiedAt = this.clock.now();
    return this.insert({ ...input, passwordHash: null, emailVerifiedAt }, manager);
  }

  async findByEmail(email: string, manager?: EntityManager): Promise<UserSummary | null> {
    // TypeORM drops an empty condition, which would return somebody else.
    if (!email) return null;
    const user = await this.repository(manager).findOneBy({ email });
    return user && toSummary(user);
  }

  async findByGoogleSub(googleSub: string, manager: EntityManager): Promise<UserSummary | null> {
    if (!googleSub) return null;
    const user = await this.repository(manager).findOneBy({ googleSub });
    return user && toSummary(user);
  }

  /** False when the user is already linked to another Google account. */
  async linkGoogle(id: string, googleSub: string, manager: EntityManager): Promise<boolean> {
    const repository = this.repository(manager);
    const { affected } = await repository.update({ id, googleSub: IsNull() }, { googleSub });
    return Boolean(affected);
  }

  async setPassword(id: string, password: string, manager: EntityManager): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    await this.repository(manager).update({ id }, { passwordHash });
  }

  async findById(id: string): Promise<UserSummary | null> {
    // TypeORM drops an empty condition, which would return somebody else.
    if (!id) return null;
    const user = await this.users.findOneBy({ id });
    return user && toSummary(user);
  }

  async findByCredentials({ email, password }: Credentials): Promise<UserSummary | null> {
    const user = await this.users.findOneBy({ email });
    const matches = await this.passwords.verify(user?.passwordHash ?? null, password);
    return user && matches ? toSummary(user) : null;
  }

  /** Null when the account has no password (it signs in with Google). */
  async checkPassword(id: string, password: string): Promise<boolean | null> {
    const user = id ? await this.users.findOneBy({ id }) : null;
    if (user && !user.passwordHash) return null;
    return this.passwords.verify(user?.passwordHash ?? null, password);
  }

  /** Sessions and tokens go with the user; student records stay, without the link. */
  async remove(id: string, manager: EntityManager): Promise<void> {
    // TypeORM drops an empty condition, which would delete everyone.
    if (!id) throw new Error('remove requires a userId');
    await this.repository(manager).delete({ id });
  }

  /** Keeps the first verification date. */
  async markEmailVerified(id: string, manager?: EntityManager): Promise<void> {
    const emailVerifiedAt = this.clock.now();
    await this.repository(manager).update({ id, emailVerifiedAt: IsNull() }, { emailVerifiedAt });
  }

  async touchLastSeen(id: string): Promise<void> {
    await this.users.update({ id }, { lastSeenAt: this.clock.now() });
  }

  async removePassword(id: string, manager: EntityManager): Promise<void> {
    await this.repository(manager).update({ id }, { passwordHash: null });
  }

  private async insert(values: Partial<User>, manager?: EntityManager): Promise<UserSummary> {
    const repository = this.repository(manager);
    try {
      return toSummary(await repository.save(repository.create(values)));
    } catch (error) {
      if (!isEmailTaken(error)) throw error;
      throw new ProblemException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'Email is already registered');
    }
  }

  private repository(manager?: EntityManager): Repository<User> {
    return manager ? manager.getRepository(User) : this.users;
  }
}
