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
    const repository = this.repository(manager);
    try {
      const user = await repository.save(
        repository.create({ email, name, passwordHash, emailVerifiedAt: null }),
      );
      return toSummary(user);
    } catch (error) {
      if (!isEmailTaken(error)) throw error;
      throw new ProblemException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'Email is already registered');
    }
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

  /** Keeps the first verification date. */
  async markEmailVerified(id: string, manager?: EntityManager): Promise<void> {
    const emailVerifiedAt = this.clock.now();
    await this.repository(manager).update({ id, emailVerifiedAt: IsNull() }, { emailVerifiedAt });
  }

  async touchLastSeen(id: string): Promise<void> {
    await this.users.update({ id }, { lastSeenAt: this.clock.now() });
  }

  private repository(manager?: EntityManager): Repository<User> {
    return manager ? manager.getRepository(User) : this.users;
  }
}
