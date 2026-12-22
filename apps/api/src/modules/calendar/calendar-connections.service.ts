import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { CryptoService } from '../../common/crypto';
import { runInTransaction } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { JobsService } from '../../common/jobs';
import { TenantRepository } from '../../common/tenant';
import { FULL_SYNC_JOB } from './calendar-job-names';
import type { CalendarDto } from './dto/calendar.dto';
import { CalendarConnection } from './entities/calendar-connection.entity';
import { GoogleCalendarClient } from './google-calendar.client';
import type { CalendarAccess } from './google-calendar.client';

export type ActiveConnection = {
  access: CalendarAccess;
  createMeetLinks: boolean;
  /** Records that Google refused this grant, unless the teacher has connected again since. */
  markBroken: (reason: string) => Promise<void>;
};

/** The calendar connection of each teacher. */
@Injectable()
export class CalendarConnectionsService {
  private readonly logger = new Logger(CalendarConnectionsService.name);
  private readonly connections: TenantRepository<CalendarConnection>;

  constructor(
    @InjectRepository(CalendarConnection)
    private readonly repository: Repository<CalendarConnection>,
    private readonly crypto: CryptoService,
    private readonly google: GoogleCalendarClient,
    private readonly jobs: JobsService,
    private readonly dataSource: DataSource,
  ) {
    this.connections = new TenantRepository(repository);
  }

  async describe(teacherId: string): Promise<CalendarDto> {
    const connection = await this.find(teacherId);
    return {
      connected: connection !== undefined,
      status: connection?.status ?? null,
      createMeetLinks: connection?.createMeetLinks ?? false,
    };
  }

  /** Stores the grant and asks for every upcoming lesson to be synced. */
  async connect(teacherId: string, refreshToken: string): Promise<void> {
    const refreshTokenEncrypted = this.crypto.encrypt(refreshToken);
    await runInTransaction(this.dataSource, async (manager) => {
      const connections = new TenantRepository(manager.getRepository(CalendarConnection));
      const columns = { refreshTokenEncrypted, status: 'active', lastError: null } as const;
      await connections.upsert(teacherId, columns, []);
      await this.requestFullSync(teacherId, manager);
    });
  }

  /** Asks for every upcoming lesson to be synced again, if a calendar is connected. */
  async resyncIfConnected(teacherId: string, tx: EntityManager): Promise<void> {
    const connections = new TenantRepository(tx.getRepository(CalendarConnection));
    const [connection] = await connections.find(teacherId);
    if (connection?.status === 'active') await this.requestFullSync(teacherId, tx);
  }

  async setMeetLinks(teacherId: string, createMeetLinks: boolean): Promise<CalendarDto> {
    const connection = await this.findOrFail(teacherId);
    const isTurningOn = createMeetLinks && !connection.createMeetLinks;
    await runInTransaction(this.dataSource, async (manager) => {
      const changed = { id: connection.id, teacherId };
      await manager.getRepository(CalendarConnection).update(changed, { createMeetLinks });
      // Lessons already in the calendar get their link now rather than at their next change.
      if (isTurningOn) await this.requestFullSync(teacherId, manager);
    });
    return this.describe(teacherId);
  }

  async disconnect(teacherId: string): Promise<void> {
    const connection = await this.findOrFail(teacherId);
    try {
      await this.google.revoke(this.crypto.decrypt(connection.refreshTokenEncrypted));
    } catch (error) {
      // Best effort: the teacher can also remove the access in their Google account.
      this.logger.warn({ err: error, teacherId }, 'Calendar token revocation failed');
    }
    await this.connections.delete(teacherId, connection.id);
  }

  async disconnectIfConnected(teacherId: string): Promise<void> {
    if (await this.find(teacherId)) await this.disconnect(teacherId);
  }

  /** Null when there is nothing to sync to: not connected, or the grant was refused. */
  async findActive(teacherId: string): Promise<ActiveConnection | null> {
    const connection = await this.find(teacherId);
    if (connection?.status !== 'active') return null;
    const { calendarId, createMeetLinks, refreshTokenEncrypted } = connection;
    const refreshToken = this.crypto.decrypt(refreshTokenEncrypted);
    const markBroken = async (reason: string) => {
      const columns = { status: 'broken', lastError: reason } as const;
      await this.repository.update({ teacherId, refreshTokenEncrypted }, columns);
    };
    return { access: { refreshToken, calendarId }, createMeetLinks, markBroken };
  }

  private requestFullSync(teacherId: string, tx: EntityManager): Promise<void> {
    return this.jobs.enqueue(FULL_SYNC_JOB, { teacherId }, { tx, singletonKey: teacherId });
  }

  private async find(teacherId: string): Promise<CalendarConnection | undefined> {
    const [connection] = await this.connections.find(teacherId);
    return connection;
  }

  private async findOrFail(teacherId: string): Promise<CalendarConnection> {
    const connection = await this.find(teacherId);
    if (!connection) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    return connection;
  }
}
