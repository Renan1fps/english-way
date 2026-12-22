import { z } from 'zod';

const ENCRYPTION_KEY_BYTES = 32;
const SESSION_SECRET_MIN_LENGTH = 32;
const DEFAULT_PORT = 3000;
const DEFAULT_TRIAL_DAYS = 14;
const DEFAULT_SUBSCRIPTION_GRACE_DAYS = 7;
const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });
const httpUrl = z.url({ protocol: /^https?$/ });
const optionalText = z
  .string()
  .optional()
  .transform((value) => value || undefined);

export const ABACATEPAY_METHODS = ['CARD', 'PIX'] as const;
const WEBHOOK_SECRET_MIN_LENGTH = 32;
/** Needed, all of them, once the subscriptions are billed through AbacatePay. */
const ABACATEPAY_REQUIRED = [
  'ABACATEPAY_API_KEY',
  'ABACATEPAY_WEBHOOK_SECRET',
  'ABACATEPAY_PRODUCT_INICIO',
  'ABACATEPAY_PRODUCT_PROFISSIONAL',
  'ABACATEPAY_PRODUCT_SEM_LIMITE',
] as const;

const abacatepayMethods = z
  .string()
  .optional()
  .transform((value) => (value || 'CARD').split(',').map((method) => method.trim()))
  .pipe(z.array(z.enum(ABACATEPAY_METHODS)).min(1));

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
    DATABASE_URL: postgresUrl,
    DATABASE_DIRECT_URL: postgresUrl,
    APP_URL: httpUrl,
    API_URL: httpUrl,
    SESSION_SECRET: z.string().min(SESSION_SECRET_MIN_LENGTH),
    MAIL_DRIVER: z.enum(['console', 'memory', 'resend', 'mailpit']).default('console'),
    // Where the `mailpit` driver posts messages; a local or CI inbox, never production.
    MAILPIT_URL: optionalText.pipe(httpUrl.optional()),
    // Exposes `POST /dev/jobs/:name` for the E2E suite. Ignored in production.
    E2E_TEST_ENDPOINTS: z.enum(['true', 'false', '']).default('false'),
    // Both are needed when MAIL_DRIVER=resend.
    RESEND_API_KEY: optionalText,
    MAIL_FROM: optionalText,
    ENCRYPTION_KEY: z
      .base64()
      .refine((key) => Buffer.from(key, 'base64').length === ENCRYPTION_KEY_BYTES, {
        message: `Must be ${ENCRYPTION_KEY_BYTES} bytes, base64 encoded`,
      }),
    // Google sign-in stays off until all three are set.
    GOOGLE_CLIENT_ID: optionalText,
    GOOGLE_CLIENT_SECRET: optionalText,
    GOOGLE_REDIRECT_URI: optionalText.pipe(httpUrl.optional()),
    TRIAL_DAYS: z.coerce.number().int().positive().default(DEFAULT_TRIAL_DAYS),
    // Who bills the teachers' own subscriptions. The fake moves no money.
    SUBSCRIPTION_BILLING_PROVIDER: z.enum(['fake', 'abacatepay', '']).default('fake'),
    ABACATEPAY_API_KEY: optionalText,
    ABACATEPAY_WEBHOOK_SECRET: optionalText.pipe(
      z.string().min(WEBHOOK_SECRET_MIN_LENGTH).optional(),
    ),
    // Monthly products registered at AbacatePay, with the prices of the plans.
    ABACATEPAY_PRODUCT_INICIO: optionalText,
    ABACATEPAY_PRODUCT_PROFISSIONAL: optionalText,
    ABACATEPAY_PRODUCT_SEM_LIMITE: optionalText,
    ABACATEPAY_METHODS: abacatepayMethods,
    // Days a teacher keeps writing after the trial or the paid period ends.
    SUBSCRIPTION_GRACE_DAYS: z.coerce
      .number()
      .int()
      .min(0)
      .default(DEFAULT_SUBSCRIPTION_GRACE_DAYS),
    // Signs the fake webhooks of the platform's own provider account, apart from the teachers' ones.
    FAKE_PLATFORM_GATEWAY_SECRET: optionalText,
    // Days after the due date before an unpaid charge is marked overdue.
    CHARGE_GRACE_DAYS: z.coerce.number().int().min(0).default(0),
    // Global kill switch: while off, every new charge is collected offline.
    PLATFORM_PAYMENTS_ENABLED: z.enum(['true', 'false', '']).default('false'),
    PAYMENT_GATEWAY: z.enum(['fake', '']).default('fake'),
    // Signs the fake gateway webhooks. Without it each process uses a random one.
    FAKE_GATEWAY_SECRET: optionalText,
    // S3-compatible storage (MinIO locally, R2 in production). File uploads stay off until the
    // region, bucket and both keys are set. Leave the endpoint empty for AWS S3.
    S3_ENDPOINT: optionalText.pipe(httpUrl.optional()),
    S3_REGION: optionalText,
    S3_BUCKET: optionalText,
    S3_ACCESS_KEY_ID: optionalText,
    S3_SECRET_ACCESS_KEY: optionalText,
    S3_FORCE_PATH_STYLE: z.enum(['true', 'false', '']).default('false'),
    SENTRY_DSN: optionalText,
    GIT_SHA: optionalText,
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })

  .superRefine((env, context) => {
    if (env.SUBSCRIPTION_BILLING_PROVIDER !== 'abacatepay') return;
    for (const name of ABACATEPAY_REQUIRED.filter((key) => !env[key])) {
      context.addIssue({ code: 'custom', path: [name], message: 'Required by abacatepay' });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(env: Record<string, unknown>): Env {
  const result = envSchema.safeParse(env);
  if (result.success) return result.data;
  throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
}
