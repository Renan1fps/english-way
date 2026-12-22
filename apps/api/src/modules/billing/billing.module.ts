import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractsModule } from '../contracts';
import { LessonLogsModule } from '../lesson-logs';
import { SchedulingModule } from '../scheduling';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { BillingOverview } from './billing-overview';
import { ChargeGenerationService } from './charge-generation.service';
import { ChargeHooks } from './charge-hooks';
import { ChargeIssuer } from './charge-issuer';
import { ChargeSettlement } from './charge-settlement';
import { ChargeViewsService } from './charge-views.service';
import { ChargeWritesService } from './charge-writes.service';
import { ChargesController } from './charges.controller';
import { ChargesService } from './charges.service';
import { Charge } from './entities/charge.entity';
import { PaymentEvent } from './entities/payment-event.entity';
import { TeacherPaymentAccount } from './entities/teacher-payment-account.entity';
import { FakeGatewayController } from './fake-gateway.controller';
import { GatewayCollection } from './gateway-collection';
import { FakePaymentGateway } from './gateways/fake.gateway';
import { PaymentGatewayRegistry } from './gateways/payment-gateway.registry';
import { CancelAtGatewayJob } from './jobs/cancel-at-gateway.job';
import { ProcessEventJob } from './jobs/process-event.job';
import { PaymentAccountsController } from './payment-accounts.controller';
import { PaymentAccountsService } from './payment-accounts.service';
import { PaymentEventInbox } from './payment-event-inbox';
import { PaymentEventProcessor } from './payment-event-processor';
import { PlatformCollection } from './platform-collection';
import { CreateAtGatewayJob } from './jobs/create-at-gateway.job';
import { GenerateChargesJob } from './jobs/generate-charges.job';
import { MarkOverdueJob } from './jobs/mark-overdue.job';
import { OverdueService } from './overdue.service';
import { StudentChargesController } from './student-charges.controller';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Charge, PaymentEvent, TeacherPaymentAccount]),
    ContractsModule,
    SchedulingModule,
    StudentsModule,
    TeachersModule,
    LessonLogsModule,
  ],
  controllers: [
    ChargesController,
    StudentChargesController,
    PaymentAccountsController,
    WebhooksController,
    FakeGatewayController,
  ],
  providers: [
    ChargesService,
    BillingOverview,
    ChargeViewsService,
    ChargeWritesService,
    ChargeGenerationService,
    ChargeIssuer,
    ChargeSettlement,
    ChargeHooks,
    OverdueService,
    GenerateChargesJob,
    MarkOverdueJob,
    CreateAtGatewayJob,
    { provide: GatewayCollection, useClass: PlatformCollection },
    FakePaymentGateway,
    PaymentGatewayRegistry,
    PaymentAccountsService,
    WebhooksService,
    PaymentEventInbox,
    PaymentEventProcessor,
    ProcessEventJob,
    CancelAtGatewayJob,
  ],
  exports: [ChargesService, ChargeHooks, PaymentEventInbox],
})
export class BillingModule {}
