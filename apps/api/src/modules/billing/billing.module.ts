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
import { GatewayCollection, NoGatewayCollection } from './gateway-collection';
import { CreateAtGatewayJob } from './jobs/create-at-gateway.job';
import { GenerateChargesJob } from './jobs/generate-charges.job';
import { MarkOverdueJob } from './jobs/mark-overdue.job';
import { OverdueService } from './overdue.service';
import { StudentChargesController } from './student-charges.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Charge]),
    ContractsModule,
    SchedulingModule,
    StudentsModule,
    TeachersModule,
    LessonLogsModule,
  ],
  controllers: [ChargesController, StudentChargesController],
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
    { provide: GatewayCollection, useClass: NoGatewayCollection },
  ],
  exports: [ChargesService, ChargeHooks],
})
export class BillingModule {}
