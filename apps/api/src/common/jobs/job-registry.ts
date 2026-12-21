import { Injectable } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { jobContext } from './job-context';
import { JOB_HANDLER, JobDefinition } from './job-handler.decorator';
import type { JobName, JobPayloads } from './job-payloads';

export type RegisteredJob = JobDefinition & { handle: (data: object) => unknown };

/** The `@JobHandler` methods of every provider in the application. */
@Injectable()
export class JobRegistry {
  private jobs?: Map<JobName, RegisteredJob>;

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {}

  all(): RegisteredJob[] {
    return [...this.discovered().values()];
  }

  /** Calls the handler directly, without the queue. */
  async run<N extends JobName>(name: N, data: JobPayloads[N]): Promise<unknown> {
    const job = this.discovered().get(name);
    if (!job) throw new Error(`Job ${name} has no handler`);
    return jobContext.run(name, async () => job.handle(data as object));
  }

  private discovered(): Map<JobName, RegisteredJob> {
    if (this.jobs) return this.jobs;
    const jobs = new Map<JobName, RegisteredJob>();
    // An aliased provider is listed twice with the same instance.
    const instances = new Set<unknown>(this.discovery.getProviders().map((item) => item.instance));
    for (const job of [...instances].flatMap((instance) => this.handlersOf(instance))) {
      if (jobs.has(job.name)) throw new Error(`Job ${job.name} has more than one handler`);
      jobs.set(job.name, job);
    }
    this.jobs = jobs;
    return jobs;
  }

  private handlersOf(instance: unknown): RegisteredJob[] {
    if (!instance || typeof instance !== 'object') return [];
    const prototype = Object.getPrototypeOf(instance) as Record<string, () => unknown> | null;
    if (!prototype) return [];
    const methods = instance as Record<string, (data: object) => unknown>;
    return this.scanner.getAllMethodNames(prototype).flatMap((method) => {
      const definition = this.reflector.get<JobDefinition | undefined, symbol>(
        JOB_HANDLER,
        prototype[method]!,
      );
      return definition ? [{ ...definition, handle: (data) => methods[method]!(data) }] : [];
    });
  }
}
