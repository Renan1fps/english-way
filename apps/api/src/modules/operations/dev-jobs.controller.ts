import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth';
import { Clock } from '../../common/clock';
import { AppConfig } from '../../common/config';
import { ProblemException } from '../../common/errors';
import { JobRegistry } from '../../common/jobs';

/** Lets the E2E suite run a scheduled job now. Off unless E2E_TEST_ENDPOINTS, never in production. */
@ApiTags('dev')
@Public()
@Controller('dev/jobs')
export class DevJobsController {
  constructor(
    private readonly registry: JobRegistry,
    private readonly clock: Clock,
    private readonly config: AppConfig,
  ) {}

  @Post(':name')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The job ran to completion' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND, always unless enabled for tests' })
  async run(@Param('name') name: string): Promise<void> {
    // Only scheduled jobs: their data is nothing but the instant they stand for.
    const job = this.registry.all().find((candidate) => candidate.name === name && candidate.cron);
    if (!this.config.e2eTestEndpoints || !job) {
      throw new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Resource not found');
    }
    await job.handle({ scheduledFor: this.clock.now().toISOString() });
  }
}
