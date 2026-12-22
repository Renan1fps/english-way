import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Response } from 'express';
import { EntityManager, IsNull, LessThan, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { visitorAddress } from './client-address';
import { Session } from './entities/session.entity';
import { User } from './entities/user.entity';
import { generateToken, hashToken } from './secret-token';
import { clearSessionCookie, SESSION_TTL_MS, setSessionCookie } from './session-cookie';
import { UsersService } from './users.service';

const REFRESH_INTERVAL_MS = 60 * 60 * 1000;
const USER_AGENT_MAX_LENGTH = 512;

type ActiveSession = { id: string; userId: string; email: string; expiresAt: Date };

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    private readonly users: UsersService,
    private readonly config: AppConfig,
    private readonly clock: Clock,
  ) {}

  /** Signs the user in on this response. */
  async start(userId: string, response: Response): Promise<void> {
    const token = generateToken();
    await this.sessions.insert({
      userId,
      tokenHash: hashToken(token),
      expiresAt: this.expiryFromNow(),
      userAgent: response.req.get('user-agent')?.slice(0, USER_AGENT_MAX_LENGTH) ?? null,
      ip: visitorAddress(response.req),
    });
    await this.users.touchLastSeen(userId);
    setSessionCookie(response, token, this.config.isProduction);
  }

  /** The user behind a valid token, sliding the session forward at most once an hour. */
  async authenticate(token: string, response: Response): Promise<AuthUser | null> {
    const session = await this.findActive(token);
    if (!session) return null;
    if (await this.slide(session)) {
      setSessionCookie(response, token, this.config.isProduction);
    }
    return { userId: session.userId, email: session.email, sessionId: session.id };
  }

  async end(sessionId: string, response: Response): Promise<void> {
    await this.sessions.update({ id: sessionId }, { revokedAt: this.clock.now() });
    clearSessionCookie(response, this.config.isProduction);
  }

  /** Clears the cookie of a session that no longer exists. */
  forget(response: Response): void {
    clearSessionCookie(response, this.config.isProduction);
  }

  async revokeAll(userId: string, manager?: EntityManager): Promise<void> {
    // TypeORM drops an empty condition, which would revoke everyone's sessions.
    if (!userId) throw new Error('revokeAll requires a userId');
    const repository = manager ? manager.getRepository(Session) : this.sessions;
    await repository.update({ userId, revokedAt: IsNull() }, { revokedAt: this.clock.now() });
  }

  private findActive(token: string): Promise<ActiveSession | undefined> {
    return this.sessions
      .createQueryBuilder('session')
      .innerJoin(User, 'user', 'user.id = session.userId')
      .select('session.id', 'id')
      .addSelect('session.userId', 'userId')
      .addSelect('session.expiresAt', 'expiresAt')
      .addSelect('user.email', 'email')
      .where('session.tokenHash = :tokenHash', { tokenHash: hashToken(token) })
      .andWhere('session.revokedAt IS NULL')
      .andWhere('session.expiresAt > :now', { now: this.clock.now() })
      .getRawOne<ActiveSession>();
  }

  // The last refresh is one TTL before the expiry, so no extra column is needed. The condition is
  // part of the update so that concurrent requests refresh once.
  private async slide({ id, userId, expiresAt }: ActiveSession): Promise<boolean> {
    const next = this.expiryFromNow();
    const staleBefore = new Date(next.getTime() - REFRESH_INTERVAL_MS);
    if (expiresAt >= staleBefore) return false;
    const { affected } = await this.sessions.update(
      { id, expiresAt: LessThan(staleBefore) },
      { expiresAt: next },
    );
    if (!affected) return false;
    await this.users.touchLastSeen(userId);
    return true;
  }

  private expiryFromNow(): Date {
    return new Date(this.clock.now().getTime() + SESSION_TTL_MS);
  }
}
