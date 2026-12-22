import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth';
import { BillingModule } from '../billing';
import { CalendarModule } from '../calendar';
import { MaterialsModule } from '../materials';
import { StudentsModule } from '../students';
import { SubscriptionsModule } from '../subscriptions';
import { TeachersModule } from '../teachers';
import { AccountDeletionService } from './account-deletion.service';
import { AccountExportService } from './account-export.service';
import { AccountController } from './account.controller';
import { RetainedCharge } from './entities/retained-charge.entity';
import { PurgeRetainedJob } from './purge-retained.job';

@Module({
  imports: [
    TypeOrmModule.forFeature([RetainedCharge]),
    AuthModule,
    TeachersModule,
    StudentsModule,
    SubscriptionsModule,
    CalendarModule,
    MaterialsModule,
    BillingModule,
  ],
  controllers: [AccountController],
  providers: [AccountDeletionService, AccountExportService, PurgeRetainedJob],
})
export class AccountModule {}
