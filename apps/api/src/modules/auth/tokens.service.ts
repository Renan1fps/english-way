import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, MoreThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { ProblemException } from '../../common/errors';
import { AuthToken } from './entities/auth-token.entity';
import type { AuthTokenKind } from './entities/auth-token.entity';
import { generateToken, hashToken } from './secret-token';

export type TokenSubject = { userId?: string; studentId?: string };

export type IssueTokenInput = TokenSubject & { ttl: number };

export type ConsumedToken = { userId: string | null; studentId: string | null };

// The kinds that act on an existing account. An invite is left alone: it may be the one in use.
const ACCOUNT_TOKEN_KINDS: AuthTokenKind[] = ['email_verify', 'password_reset'];

/** Single-use, expiring tokens. Pass a transaction manager to make a write part of it. */
@Injectable()
export class TokensService {
  constructor(
    @InjectRepository(AuthToken) private readonly tokens: Repository<AuthToken>,
    private readonly clock: Clock,
  ) {}

  /** Returns the raw token, which is never stored and cannot be recovered. */
  async issue(
    kind: AuthTokenKind,
    { userId, studentId, ttl }: IssueTokenInput,
    manager?: EntityManager,
  ): Promise<string> {
    const token = generateToken();
    await this.repository(manager).insert({
      kind,
      tokenHash: hashToken(token),
      userId: userId ?? null,
      studentId: studentId ?? null,
      expiresAt: new Date(this.clock.now().getTime() + ttl),
    });
    return token;
  }

  /** What a token stands for while it can still be used, without spending it. */
  async find(
    kind: AuthTokenKind,
    rawToken: string,
    manager?: EntityManager,
  ): Promise<ConsumedToken | null> {
    const where = { kind, tokenHash: hashToken(rawToken), ...this.unspent() };
    const token = await this.repository(manager).findOneBy(where);
    return token && { userId: token.userId, studentId: token.studentId };
  }

  /** Whether an invite was ever issued for any of the students, used or not. */
  hasInvite(studentIds: string[]): Promise<boolean> {
    return this.tokens.existsBy({ kind: 'invite', studentId: In(studentIds) });
  }

  /** Spends the student's outstanding invite links. */
  async revokeInvites(studentId: string, manager: EntityManager): Promise<void> {
    // TypeORM drops an empty condition, which would spend everyone's invites.
    if (!studentId) throw new Error('revokeInvites requires a studentId');
    await this.repository(manager).update(
      { studentId, kind: 'invite', usedAt: IsNull() },
      { usedAt: this.clock.now() },
    );
  }

  /** Marks the token used. One statement, so two concurrent calls cannot both succeed. */
  async consume(
    kind: AuthTokenKind,
    rawToken: string,
    manager?: EntityManager,
  ): Promise<ConsumedToken> {
    const tokenHash = hashToken(rawToken);
    const result = await this.repository(manager)
      .createQueryBuilder()
      .update()
      .set({ usedAt: this.clock.now() })
      .where({ kind, tokenHash, ...this.unspent() })
      .returning(['userId', 'studentId'])
      .execute();
    const [row] = result.raw as { user_id: string | null; student_id: string | null }[];
    if (!row) {
      throw new ProblemException(HttpStatus.BAD_REQUEST, 'TOKEN_INVALID', 'Invalid or expired');
    }
    return { userId: row.user_id, studentId: row.student_id };
  }

  /** Spends the user's outstanding verification and password reset links. */
  async revokeAccountTokens(userId: string, manager: EntityManager): Promise<void> {
    // TypeORM drops an empty condition, which would spend everyone's tokens.
    if (!userId) throw new Error('revokeAccountTokens requires a userId');
    await this.repository(manager).update(
      { userId, kind: In(ACCOUNT_TOKEN_KINDS), usedAt: IsNull() },
      { usedAt: this.clock.now() },
    );
  }

  private unspent() {
    return { usedAt: IsNull(), expiresAt: MoreThan(this.clock.now()) };
  }

  private repository(manager?: EntityManager): Repository<AuthToken> {
    return manager ? manager.getRepository(AuthToken) : this.tokens;
  }
}
