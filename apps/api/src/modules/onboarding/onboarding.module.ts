import { Module } from '@nestjs/common';
import { ContractsModule } from '../contracts';
import { StudentsModule } from '../students';
import { TeachersModule } from '../teachers';
import { OnboardingController } from './onboarding.controller';

@Module({
  imports: [ContractsModule, StudentsModule, TeachersModule],
  controllers: [OnboardingController],
})
export class OnboardingModule {}
