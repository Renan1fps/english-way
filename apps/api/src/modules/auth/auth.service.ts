import { HttpStatus, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { AppConfig } from '../../common/config';
import { runInTransaction } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { EmailQueue } from '../notifications';
import { AuthHooks } from './auth-hooks';
import type { LoginDto } from './dto/login.dto';
import type { MeDto } from './dto/me.dto';
import type { RegisterDto } from './dto/register.dto';
import type { AuthTokenKind } from './entities/auth-token.entity';
import { SessionsService } from './sessions.service';
import { TokensService } from './tokens.service';
import type { ConsumedToken, IssueTokenInput } from './tokens.service';
import { UsersService } from './users.service';
import type { NewPasswordUser, UserSummary } from './users.service';

export const EMAIL_VERIFY_TTL_MS = 48 * 60 * 60 * 1000;

// The web page that posts the token to /auth/email/verify.
const EMAIL_VERIFY_PATH = '/verificar-email';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly tokens: TokensService,
    private readonly hooks: AuthHooks,
    private readonly emails: EmailQueue,
    private readonly config: AppConfig,
    private readonly dataSource: DataSource,
  ) {}

  createUserWithPassword(input: NewPasswordUser, manager?: EntityManager): Promise<UserSummary> {
    return this.users.createWithPassword(input, manager);
  }

  findUserById(id: string): Promise<UserSummary | null> {
    return this.users.findById(id);
  }

  findUserByEmail(email: string, manager?: EntityManager): Promise<UserSummary | null> {
    return this.users.findByEmail(email, manager);
  }

  createSessionFor(userId: string, response: Response): Promise<void> {
    return this.sessions.start(userId, response);
  }

  issueToken(
    kind: AuthTokenKind,
    input: IssueTokenInput,
    manager?: EntityManager,
  ): Promise<string> {
    return this.tokens.issue(kind, input, manager);
  }

  consumeToken(
    kind: AuthTokenKind,
    rawToken: string,
    manager?: EntityManager,
  ): Promise<ConsumedToken> {
    return this.tokens.consume(kind, rawToken, manager);
  }

  findToken(
    kind: AuthTokenKind,
    rawToken: string,
    manager?: EntityManager,
  ): Promise<ConsumedToken | null> {
    return this.tokens.find(kind, rawToken, manager);
  }

  revokeInvites(studentId: string, manager: EntityManager): Promise<void> {
    return this.tokens.revokeInvites(studentId, manager);
  }

  hasInvite(studentIds: string[]): Promise<boolean> {
    return this.tokens.hasInvite(studentIds);
  }

  revokeAllSessions(userId: string, manager?: EntityManager): Promise<void> {
    return this.sessions.revokeAll(userId, manager);
  }

  /** Guards an irreversible action of the signed-in user. */
  async confirmPassword(userId: string, password: string): Promise<void> {
    const matches = await this.users.checkPassword(userId, password);
    if (matches) return;
    const code = matches === null ? 'PASSWORD_NOT_SET' : 'INVALID_PASSWORD';
    throw new ProblemException(HttpStatus.UNPROCESSABLE_ENTITY, code, 'Password not confirmed');
  }

  deleteUser(userId: string, manager: EntityManager): Promise<void> {
    return this.users.remove(userId, manager);
  }

  forgetSession(response: Response): void {
    this.sessions.forget(response);
  }

  async register(input: RegisterDto, response: Response): Promise<UserSummary> {
    const user = await runInTransaction(this.dataSource, (manager) =>
      this.createRegisteredUser(input, manager),
    );
    await this.sessions.start(user.id, response);
    return user;
  }

  async login(input: LoginDto, response: Response): Promise<void> {
    const user = await this.users.findByCredentials(input);
    if (!user) {
      throw new ProblemException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
    }
    await this.sessions.start(user.id, response);
  }

  logout({ sessionId }: AuthUser, response: Response): Promise<void> {
    return this.sessions.end(sessionId, response);
  }

  async me({ userId }: AuthUser): Promise<MeDto> {
    const user = await this.requireUser(userId);
    const contributed = await this.hooks.contributeToMe(userId);
    return { teacher: null, enrollments: [], ...contributed, ...user };
  }

  async verifyEmail(rawToken: string): Promise<void> {
    await runInTransaction(this.dataSource, async (manager) => {
      const { userId } = await this.tokens.consume('email_verify', rawToken, manager);
      if (userId) await this.users.markEmailVerified(userId, manager);
    });
  }

  async resendVerification({ userId }: AuthUser): Promise<void> {
    const user = await this.requireUser(userId);
    if (user.emailVerified) return;
    await runInTransaction(this.dataSource, (manager) => this.sendVerification(user, manager));
  }

  private async createRegisteredUser(
    input: RegisterDto,
    manager: EntityManager,
  ): Promise<UserSummary> {
    const user = await this.users.createWithPassword(input, manager);
    await this.hooks.userRegistered(user, manager);
    await this.sendVerification(user, manager);
    return user;
  }

  private async sendVerification(
    { id, email, name }: UserSummary,
    manager: EntityManager,
  ): Promise<void> {
    const subject = { userId: id, ttl: EMAIL_VERIFY_TTL_MS };
    const token = await this.tokens.issue('email_verify', subject, manager);
    const link = new URL(EMAIL_VERIFY_PATH, this.config.appUrl);
    link.searchParams.set('token', token);
    await this.emails.enqueue(
      { to: email, template: 'email-verify', data: { name, link: link.toString() } },
      { idempotencyKey: `email-verify:${randomUUID()}`, tx: manager },
    );
  }

  private async requireUser(userId: string): Promise<UserSummary> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new ProblemException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Sign in first');
    }
    return user;
  }
}
