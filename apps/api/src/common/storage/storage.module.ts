import { Global, Module } from '@nestjs/common';
import { AppConfig } from '../config';
import { S3StorageService } from './s3-storage.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [
    {
      provide: StorageService,
      inject: [AppConfig],
      useFactory: (config: AppConfig) => new S3StorageService(config.storage),
    },
  ],
  exports: [StorageService],
})
export class StorageModule {}
