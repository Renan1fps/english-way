import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PoliciesModule } from '../policies';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { ContractViewsService } from './contract-views.service';
import { ContractWritesService } from './contract-writes.service';
import { ContractsController } from './contracts.controller';
import { ContractsService } from './contracts.service';
import { CreditsService } from './credits.service';
import { ContractPause } from './entities/contract-pause.entity';
import { Contract } from './entities/contract.entity';
import { CreditEntry } from './entities/credit-entry.entity';
import { ExpireCreditsJob } from './expire-credits.job';
import { LessonSyncRequests } from './lesson-sync-requests';
import { EffectivePackCreditPolicy, PackCreditPolicy } from './pack-credit-policy';
import { PausesService } from './pauses.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Contract, ContractPause, CreditEntry]),
    StudentsModule,
    TeachersModule,
    PoliciesModule,
  ],
  controllers: [ContractsController],
  providers: [
    ContractsService,
    ContractViewsService,
    ContractWritesService,
    CreditsService,
    PausesService,
    LessonSyncRequests,
    ExpireCreditsJob,
    { provide: PackCreditPolicy, useClass: EffectivePackCreditPolicy },
  ],
  exports: [ContractsService],
})
export class ContractsModule {}
