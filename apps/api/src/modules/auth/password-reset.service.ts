import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { AppConfig } from '../../common/config';
import { runInTransaction } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { EmailQueue } from '../notifications';
import type { ResetPasswordDto } from './dto/reset-password.dto';
import { SessionsService } from './sessions.service';
import { TokensService } from './tokens.service';
import { UsersService } from './users.service';
import type { UserSummary } from './users.service';

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

// The web page that posts the token to /auth/password/reset.
const PASSWORD_RESET_PATH = '/redefinir-senha';

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly tokens: TokensService,
    private readonly emails: EmailQueue,
    private readonly config: AppConfig,
    private readonly dataSource: DataSource,
  ) {}

  /** Answers the same whether or not the email is registered, including when queueing fails. */
  async request(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) return;
    try {
      await runInTransaction(this.dataSource, (manager) => this.sendLink(user, manager));
    } catch (error) {
      this.logger.error(
        { err: error, userId: user.id },
        'Could not queue the password reset email',
      );
    }
  }

  /** Signs out every device and signs in the one that chose the new password. */
  async reset(input: ResetPasswordDto, response: Response): Promise<void> {
    const userId = await runInTransaction(this.dataSource, (manager) =>
      this.replacePassword(input, manager),
    );
    await this.sessions.start(userId, response);
  }

  private async replacePassword(
    { token, password }: ResetPasswordDto,
    manager: EntityManager,
  ): Promise<string> {
    const { userId } = await this.tokens.consume('password_reset', token, manager);
    if (!userId) {
      throw new ProblemException(HttpStatus.BAD_REQUEST, 'TOKEN_INVALID', 'Invalid or expired');
    }
    await this.users.setPassword(userId, password, manager);
    // The link arrived by email, so the mailbox is theirs.
    await this.users.markEmailVerified(userId, manager);
    await this.sessions.revokeAll(userId, manager);
    await this.tokens.revokeAccountTokens(userId, manager);
    return userId;
  }

  private async sendLink({ id, email, name }: UserSummary, manager: EntityManager): Promise<void> {
    const subject = { userId: id, ttl: PASSWORD_RESET_TTL_MS };
    const token = await this.tokens.issue('password_reset', subject, manager);
    const link = new URL(PASSWORD_RESET_PATH, this.config.appUrl);
    link.searchParams.set('token', token);
    await this.emails.enqueue(
      { to: email, template: 'password-reset', data: { name, link: link.toString() } },
      { idempotencyKey: `password-reset:${randomUUID()}`, tx: manager },
    );
  }
}
