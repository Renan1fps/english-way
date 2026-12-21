import { Module } from '@nestjs/common';
import { AppModule } from './app.module';
import { JobsWorkerModule } from './common/jobs';

/** Every module of the application, with its job handlers consuming the queues. */
@Module({ imports: [AppModule, JobsWorkerModule] })
export class WorkerModule {}
