import { Injectable, OnModuleInit } from '@nestjs/common';
import { MakeupsService } from '../scheduling';
import { OverviewContributors } from './overview-contributors';
import type { OverviewContributor } from './overview-contributors';
import type { StudentRef } from './student-record.service';

/** Registered here because scheduling cannot import this module, which is built on top of it. */
@Injectable()
export class MakeupsOverview implements OverviewContributor, OnModuleInit {
  constructor(
    private readonly contributors: OverviewContributors,
    private readonly makeups: MakeupsService,
  ) {}

  onModuleInit(): void {
    this.contributors.register(this);
  }

  async openMakeups(student: StudentRef): Promise<number> {
    return (await this.makeups.listOpen(student)).length;
  }
}
