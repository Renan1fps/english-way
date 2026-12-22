import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth';
import { NotificationsModule } from '../notifications';
import { TeachersModule } from '../teachers';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsService } from './enrollments.service';
import { LevelHistory } from './entities/level-history.entity';
import { Student } from './entities/student.entity';
import { ImportController } from './import.controller';
import { ImportService } from './import.service';
import { InviteAcceptanceController } from './invite-acceptance.controller';
import { InvitesController } from './invites.controller';
import { InvitesService } from './invites.service';
import { LevelsService } from './levels.service';
import { StudentAuthIntegration } from './student-auth-integration';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Student, LevelHistory]),
    AuthModule,
    NotificationsModule,
    TeachersModule,
  ],
  controllers: [
    ImportController,
    StudentsController,
    InvitesController,
    InviteAcceptanceController,
    EnrollmentsController,
  ],
  providers: [
    StudentsService,
    LevelsService,
    ImportService,
    InvitesService,
    EnrollmentsService,
    StudentAuthIntegration,
  ],
  exports: [StudentsService, EnrollmentsService, InvitesService, LevelsService],
})
export class StudentsModule {}
