# Operations

Running, watching and securing TeacherHub. Nothing here needs an external account to work
locally; what does need one is marked **not verified**.

## E2E suite

`docker-compose.e2e.yml` starts a staging-like stack: the API and the worker from the production
image, Postgres, MinIO and Mailpit, with the fake payment gateway. The web app runs on the host
from its production build. The CI job `e2e` runs it on every push to `main` and nightly.

With the default ports (3000, 3001, 9000, 8025) free:

```bash
docker compose -f docker-compose.e2e.yml up --build --detach --wait
STORAGE_ORIGIN=http://s3.localhost:9000 npm run build -w apps/web
npm exec -w apps/web -- playwright install chromium   # once
npm run test:e2e -w apps/web
docker compose -f docker-compose.e2e.yml down --volumes
```

To run beside another stack, give it its own name and ports. `API_URL` must be set for **both**
the build (the `/api/*` rewrite) and the test run (the server-rendered pages call the API too):

```bash
export E2E_PROJECT=th-e2e E2E_API_PORT=13000 E2E_WEB_PORT=13001 E2E_S3_PORT=19000 E2E_MAILPIT_PORT=18025
export API_URL=http://localhost:13000 STORAGE_ORIGIN=http://s3.localhost:19000
export E2E_BASE_URL=http://localhost:13001 E2E_MAILPIT_URL=http://localhost:18025
```

The stack differs from production in three ways, all refused when `NODE_ENV=production`:

- `MAIL_DRIVER=mailpit` delivers to a Mailpit inbox, where the tests read the links.
- `E2E_TEST_ENDPOINTS=true` enables `POST /api/v1/dev/jobs/:name`, which runs a cron job now.
- The fake gateway's `POST /api/v1/dev/fake-gateway/charges/:id/pay` plays the payer.

The fake checkout and payment URLs have no web page; the tests call the API instead. While the
provider is `fake`, the API offers no payment link, `GET /teacher/subscription` answers
`checkoutAvailable: false` and `GET /teacher/payments/account` answers `available: false`, so the
web shows the subscription as not yet available. Students never pay through the platform, and the web
has no screen for it. For the subscription's real provider, see below.

## Teacher subscription (AbacatePay)

`SUBSCRIPTION_BILLING_PROVIDER=abacatepay` turns it on; `fake` (the default) keeps development,
tests and E2E off the network. The API and the worker both need the variables, and refuse to start
without them:

| Variable                          | Value                                                  |
| --------------------------------- | ------------------------------------------------------ |
| `ABACATEPAY_API_KEY`              | `abc_dev_` (test mode) or `abc_prod_`. Secret          |
| `ABACATEPAY_WEBHOOK_SECRET`       | The webhook's secret, 32 characters or more. Secret    |
| `ABACATEPAY_PRODUCT_INICIO`       | Monthly product, R$ 29,90, no trial                    |
| `ABACATEPAY_PRODUCT_PROFISSIONAL` | Monthly product, R$ 49,90, no trial                    |
| `ABACATEPAY_PRODUCT_SEM_LIMITE`   | Monthly product, R$ 89,90, no trial                    |
| `ABACATEPAY_METHODS`              | `CARD` (default), or `CARD,PIX`                        |

**Webhook registration.** A v2 webhook, one per environment, to
`<API_URL>/api/v1/webhooks/subscriptions/abacatepay`, with the events `subscription.completed`,
`subscription.renewed`, `subscription.trial_started`, `subscription.payment_failed` and
`subscription.cancelled`. Each delivery must carry the secret (`X-Webhook-Secret`) and a valid
`X-Webhook-Signature` over the raw body; otherwise the answer is 401, which AbacatePay does not
retry. The secret also arrives in the query string, which the logs mask.

**What happens.** A plan change is a new checkout, charged at once; the old subscription is canceled
at the provider when the new one is paid. Canceling in the app stops billing at once and keeps access
until the paid period ends. The webhooks carry no period end, so it is the payment date plus one
month.

**To confirm in test mode.** The adapter was built from the documentation only, with no API key.
Before production, check with an `abc_dev_` key that:

1. Creating a checkout accepts our body: one product, `methods`, `retryPolicy`, `externalId`,
   `completionUrl`, `returnUrl`.
2. `data.checkout.externalId` comes back on every `subscription.*` event, renewals and
   cancellations included. Without it an event is ignored.
3. `data.subscription.createdAt` and `data.payment.updatedAt` are present.
4. The signature is base64 HMAC-SHA256 of the raw body with the documented public key, and the
   secret arrives in `X-Webhook-Secret`.
5. Canceling through the API emits `cancelPolicy: NOW`, stops payment retries, and answers the
   documented errors for a subscription already canceled.
6. The billing period is one calendar month.

Renewals cannot be simulated in test mode: watch the first real one. Subscriptions must also be
enabled on the production account.

## Alerts

The application writes every alert as an `error` log line and, when `SENTRY_DSN` is set, a Sentry
event. Delivery to a person (email, Slack) is configured in Sentry or in the log platform.
**Not verified:** no Sentry project exists yet, so none of the rules below has fired outside tests.

| Alert                                   | Source                                                | Signal                                      |
| --------------------------------------- | ----------------------------------------------------- | ------------------------------------------- |
| A job failed after its last retry       | Dead letter queue, `JobWorker.reportFinalFailure`     | Sentry exception tagged `job`               |
| `charges.generate` not done by 08:00    | `operations.check-charges-generated`, heartbeat row   | `alert=charges-generate-missed`             |
| Webhook failures above 5% in an hour    | `operations.check-webhooks`, every 10 minutes         | `alert=webhook-failure-rate`                |
| API 5xx above 2% over 10 minutes        | Middleware in each API instance                       | `alert=api-5xx-rate`                        |

Rules to create in Sentry: one on new or regressed issues with a `job` tag, and one on events with
an `alert` tag.

Limits of these checks:

- A webhook event counts as failed when it has an error or is still unprocessed after 15 minutes.
  There is no minimum volume, so one failure in a quiet hour alerts.
- The 5xx rate is per instance, ignores windows with fewer than 50 requests and resets on restart.
- **The worker cannot report that it is down**, and all the checks except the 5xx one run in it.
  Point an external uptime monitor at `/api/v1/health` and alert on `degraded: true` (queue lag
  above 10 minutes). The endpoint answers 200 either way, so the monitor must read the body.
- The worker takes one job at a time from each queue and polls every 2 seconds, so email goes out
  at about 30 messages a minute per worker. Watch the queue lag as the user base grows.

## Sentry

Optional in both apps; without the DSN nothing is sent.

- API and worker: `SENTRY_DSN`; `GIT_SHA` is the release.
- Web: `NEXT_PUBLIC_SENTRY_DSN` at build time. The release is `GIT_SHA`, else Vercel's commit, else
  the git checkout.
- Source maps upload during `next build` when `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and
  `SENTRY_PROJECT` are set. **Not verified:** it needs a real Sentry account.

## Product metrics

`metrics.daily` (05:30 in Brasília) writes one row a day to `daily_metrics` and logs it. A rerun
replaces the day's row. Ratios are null when there is nothing to divide by.

| Metric                     | Definition                                                              |
| -------------------------- | ----------------------------------------------------------------------- |
| Weekly active teachers     | Teachers seen in the last 7 days                                        |
| Log ratio                  | Completed lessons of the last 30 days that have a log                   |
| Monthly active students    | Users linked to a student record and seen in the last 30 days           |
| Median time to log         | Minutes from the end of a lesson to its log, last 30 days               |
| Platform-paid share        | Charges paid in the last 30 days that were paid through the platform    |
| Trial-to-paid conversion   | Teachers whose trial ended and who have a subscription at the gateway   |

## Personal data (LGPD)

The privacy policy and terms at `/privacidade` and `/termos` are **placeholders** that need legal
text before launch. There is no formal DPO process.

**Export** — `GET /api/v1/me/export` returns the signed-in user's data as JSON. A student gets only
what the teacher shared with them: private notes and unshared items stay out. Confirm that boundary
with legal advice. Password hashes, tokens and encrypted credentials are never exported.

**Teacher deletion** — `DELETE /api/v1/teacher/account`, confirmed by password:

1. Cancels the subscription, disconnects Google Calendar and deletes the stored files. A second
   sweep runs after the presigned upload URLs expire.
2. Deletes the tenant's rows and revokes the sessions. Open charges at the gateway are canceled.
3. Deletes the user, unless another teacher has them as a student.

Paid charges are kept anonymized in `retained_charges` (kind, amount, dates, method; no teacher or
student) for **5 years**, then removed by `account.purge-retained`. Confirm the period with an
accountant.

**Student deletion** — `DELETE /api/v1/student/account` deletes the user and unlinks it from every
teacher. The teachers keep their records, with the name and what they had typed themselves.

Not covered by deletion: backups, logs, emails already handed to the provider, and finished jobs in
pg-boss until it expires them. Set retention for backups and logs where they are hosted.

Accounts that sign in only with Google have no password, so these calls answer
`PASSWORD_NOT_SET`; setting one through "forgot password" unblocks them.

## Security

**Web headers** (`apps/web/src/lib/security-headers.ts`): a Content-Security-Policy with
`frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `nosniff`,
`Permissions-Policy` and HSTS. Scripts and styles allow `'unsafe-inline'`, because Next.js writes
inline ones and nonces would make every page dynamic. A production build needs `STORAGE_ORIGIN`,
or the CSP blocks uploads.

**Session cookie**: `HttpOnly`, `SameSite=Lax`, and `Secure` in production.

**Rate limits**, counted in memory by each API instance:

| Route                        | Limit                                  |
| ---------------------------- | -------------------------------------- |
| Sign-in                      | 5 a minute per visitor and email       |
| Sign-up                      | 5 an hour per visitor                  |
| Invite acceptance            | 10 a minute per visitor                |
| Routes that send an email    | 3 an hour per address                  |
| Account deletion             | 5 an hour per account                  |

Other routes, including the export and the webhooks, have no limit. With more than one API
instance, move the counters to a shared store.

**Tenancy**: `apps/api/test/security/tenancy-audit.int-spec.ts` lists every `/teacher/**` and
`/student/**` route and fails when one has no cross-tenant probe or justified allowlist entry.

**Dependencies**: CI runs `npm audit --omit=dev --audit-level=high`.

**Before the public launch**, commission a penetration test. None has been done.
