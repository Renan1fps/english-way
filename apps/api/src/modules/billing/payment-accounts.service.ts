import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AppConfig } from '../../common/config';
import { isUniqueViolation, runInTransaction } from '../../common/db';
import { ProblemException } from '../../common/errors';
import { TeachersService } from '../teachers';
import type { PaymentAccountDto } from './dto/payment-account.dto';
import { TeacherPaymentAccount } from './entities/teacher-payment-account.entity';
import { PaymentGatewayRegistry } from './gateways/payment-gateway.registry';
import { withRetries } from './gateways/with-retries';
import { FAKE_PROVIDER } from './payment-gateway.port';
import type { TeacherAccountInput } from './payment-gateway.port';

const ACCOUNT_CONSTRAINT = 'teacher_payment_accounts_teacher_id_gateway_key';

export type NewPaymentAccount = { teacherId: string; email: string; taxId: string };

/** The teacher's account at the payment gateway. */
@Injectable()
export class PaymentAccountsService {
  constructor(
    @InjectRepository(TeacherPaymentAccount)
    private readonly accounts: Repository<TeacherPaymentAccount>,
    private readonly dataSource: DataSource,
    private readonly registry: PaymentGatewayRegistry,
    private readonly teachers: TeachersService,
    private readonly config: AppConfig,
  ) {}

  async create({ teacherId, email, taxId }: NewPaymentAccount): Promise<PaymentAccountDto> {
    if (!this.config.platformPaymentsEnabled) throw disabled();
    const gateway = this.registry.current.name;
    if (await this.accounts.existsBy({ teacherId, gateway })) throw alreadyExists();
    const { displayName: name } = await this.teachers.getById(teacherId);
    const created = await this.createAtGateway({ teacherId, name, email, taxId });
    const { externalAccountId, onboardingUrl } = created;
    // With onboarding still to do at the provider, the account cannot take charges yet.
    const status = onboardingUrl ? ('pending' as const) : ('active' as const);
    await this.store({ teacherId, gateway, externalAccountId, status });
    return { ...(await this.get(teacherId)), onboardingUrl: onboardingUrl ?? null };
  }

  async get(teacherId: string): Promise<PaymentAccountDto> {
    const gateway = this.registry.current.name;
    const account = await this.accounts.findOneBy({ teacherId, gateway });
    const available = this.isAvailable();
    // While unavailable there is nothing to open, so the answer says that instead of 404.
    if (!account && available) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    const platformPaymentsEnabled =
      this.config.platformPaymentsEnabled && (await this.teachers.hasPlatformPayments(teacherId));
    const status = account?.status ?? null;
    return { gateway, available, status, platformPaymentsEnabled, onboardingUrl: null };
  }

  private isAvailable(): boolean {
    return this.config.platformPaymentsEnabled && this.registry.current.name !== FAKE_PROVIDER;
  }

  private async createAtGateway(input: TeacherAccountInput) {
    const gateway = this.registry.current;
    try {
      return await withRetries(() => gateway.createTeacherAccount(input));
    } catch {
      // The provider's error may echo the tax id, so it is not passed on.
      throw new ProblemException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'GATEWAY_UNAVAILABLE',
        'The payment provider did not answer. Try again later',
      );
    }
  }

  private async store(
    account: Pick<TeacherPaymentAccount, 'teacherId' | 'gateway' | 'externalAccountId' | 'status'>,
  ): Promise<void> {
    try {
      await runInTransaction(this.dataSource, async (tx) => {
        await tx.insert(TeacherPaymentAccount, account);
        if (account.status === 'active') {
          await this.teachers.enablePlatformPayments(account.teacherId, tx);
        }
      });
    } catch (error) {
      if (!isUniqueViolation(error, ACCOUNT_CONSTRAINT)) throw error;
      throw alreadyExists();
    }
  }
}

function disabled(): ProblemException {
  return new ProblemException(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'PLATFORM_PAYMENTS_DISABLED',
    'Payments through the platform are not available',
  );
}

function alreadyExists(): ProblemException {
  return new ProblemException(
    HttpStatus.CONFLICT,
    'PAYMENT_ACCOUNT_EXISTS',
    'There is already a payment account',
  );
}
