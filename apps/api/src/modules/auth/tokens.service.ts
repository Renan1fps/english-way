import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, MoreThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock';
import { ProblemException } from '../../common/errors';
import { AuthToken } from './entities/auth-token.entity';
import type { AuthTokenKind } from './entities/auth-token.entity';
import { generateToken, hashToken } from './secret-token';

export type TokenSubject = { userId?: string; studentId?: string };

export type IssueTokenInput = TokenSubject & { ttl: number };

export type ConsumedToken = { userId: string | null; studentId: string | null };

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

  /** Marks the token used. One statement, so two concurrent calls cannot both succeed. */
  async consume(
    kind: AuthTokenKind,
    rawToken: string,
    manager?: EntityManager,
  ): Promise<ConsumedToken> {
    const now = this.clock.now();
    const tokenHash = hashToken(rawToken);
    const result = await this.repository(manager)
      .createQueryBuilder()
      .update()
      .set({ usedAt: now })
      .where({ kind, tokenHash, usedAt: IsNull(), expiresAt: MoreThan(now) })
      .returning(['userId', 'studentId'])
      .execute();
    const [row] = result.raw as { user_id: string | null; student_id: string | null }[];
    if (!row) {
      throw new ProblemException(HttpStatus.BAD_REQUEST, 'TOKEN_INVALID', 'Invalid or expired');
    }
    return { userId: row.user_id, studentId: row.student_id };
  }

  private repository(manager?: EntityManager): Repository<AuthToken> {
    return manager ? manager.getRepository(AuthToken) : this.tokens;
  }
}
