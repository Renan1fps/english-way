import { setTimeout as sleep } from 'node:timers/promises';

const RETRIES = 3;
const BASE_DELAY_MS = 200;

/** Runs an outbound call, retrying three times with exponential backoff before giving up. */
export async function withRetries<T>(
  call: () => Promise<T>,
  wait: (ms: number) => Promise<unknown> = sleep,
): Promise<T> {
  for (let attempt = 0; attempt < RETRIES; attempt += 1) {
    try {
      return await call();
    } catch {
      // Not swallowed: the last attempt below is the one whose error reaches the caller.
      await wait(BASE_DELAY_MS * 2 ** attempt);
    }
  }
  return call();
}
