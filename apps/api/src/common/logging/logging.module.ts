import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { AppConfig } from '../config';
import { buildLoggerOptions } from './logger-options';

@Module({
  imports: [LoggerModule.forRootAsync({ inject: [AppConfig], useFactory: buildLoggerOptions })],
})
export class LoggingModule {}
