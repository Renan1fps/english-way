import { AsyncLocalStorage } from 'node:async_hooks';
import type { JobName } from './job-payloads';

/** Which job is running, for code that a handler calls. */
export const jobContext = new AsyncLocalStorage<JobName>();
