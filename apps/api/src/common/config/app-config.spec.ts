import { ConfigService } from '@nestjs/config';
import { AppConfig } from './app-config';
import type { Env } from './env.schema';

const configOf = (env: Partial<Env>) => new AppConfig(new ConfigService<Env, true>(env));

test.each([
  ['development', 'true', true],
  ['development', 'false', false],
  ['development', undefined, false],
  ['production', 'true', false],
] as const)(
  'Deve decidir os endpoints de E2E em %s com "%s"',
  (NODE_ENV, E2E_TEST_ENDPOINTS, expected) => {
    expect(configOf({ NODE_ENV, E2E_TEST_ENDPOINTS }).e2eTestEndpoints).toBe(expected);
  },
);
