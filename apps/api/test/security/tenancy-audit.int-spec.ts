import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DataSource } from 'typeorm';
import { createTestApp, truncateAll } from '../utils';
import { seedTenant } from '../utils/seed-tenant';
import type { Tenant } from '../utils/seed-tenant';

/*
 * Every route under /teacher and /student has to be listed here, so a new endpoint fails CI until
 * somebody says how it is protected: with a probe that runs another tenant against it, or in the
 * allowlist with the reason why there is nothing of another tenant to ask for.
 */

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

type Probe = {
  /** `notFound` must answer 404; `isolated` must answer 200 without anything of the other tenant. */
  expect: 'notFound' | 'isolated';
  /** Acts as the intruder's student instead of the intruder teacher. */
  asStudent?: boolean;
  /** Each pair is a request: the path and, for writes, a valid body. */
  requests: (victim: Tenant, intruder: Tenant) => [string, object?][];
};

const notFound = (requests: Probe['requests']): Probe => ({ expect: 'notFound', requests });
const isolated = (path: string): Probe => ({ expect: 'isolated', requests: () => [[path]] });

/** A student route is asked with the victim's enrollment, and with one's own and a foreign id. */
function student(suffix: (victim: Tenant) => string, body?: object): Probe {
  return {
    expect: 'notFound',
    asStudent: true,
    requests: (victim, intruder) => {
      const path = suffix(victim);
      const owners = /\/(lessons|materials)\/[0-9a-f-]{36}/.test(path)
        ? [victim.studentId, intruder.studentId]
        : [victim.studentId];
      return owners.map((sid) => [`/student/enrollments/${sid}${path}`, body]);
    },
  };
}

const RANGE = 'from=2027-01-01&to=2027-01-31';

const PROBES: Record<string, Probe> = {
  'GET /teacher/students': isolated('/teacher/students'),
  'GET /teacher/students/:id': notFound((v) => [[`/teacher/students/${v.studentId}`]]),
  'PATCH /teacher/students/:id': notFound((v) => [
    [`/teacher/students/${v.studentId}`, { name: 'Outro' }],
  ]),
  'GET /teacher/students/:id/levels': notFound((v) => [
    [`/teacher/students/${v.studentId}/levels`],
  ]),
  'POST /teacher/students/:id/levels': notFound((v) => [
    [`/teacher/students/${v.studentId}/levels`, { cefrLevel: 'B1', assessedOn: '2027-01-10' }],
  ]),
  'POST /teacher/students/:id/invite': notFound((v) => [
    [`/teacher/students/${v.studentId}/invite`, {}],
  ]),
  'GET /teacher/students/:id/policy': notFound((v) => [
    [`/teacher/students/${v.studentId}/policy`],
  ]),
  'PUT /teacher/students/:id/policy': notFound((v) => [
    [`/teacher/students/${v.studentId}/policy`, { makeupsPerMonth: 1 }],
  ]),
  'DELETE /teacher/students/:id/policy': notFound((v) => [
    [`/teacher/students/${v.studentId}/policy`],
  ]),
  'GET /teacher/students/:id/contracts': notFound((v) => [
    [`/teacher/students/${v.studentId}/contracts`],
  ]),
  'POST /teacher/students/:id/contracts': notFound((v) => [
    [
      `/teacher/students/${v.studentId}/contracts`,
      { type: 'monthly', priceCents: 100, billingDay: 5, startsOn: '2027-02-01', slots: [] },
    ],
  ]),
  'GET /teacher/students/:id/credits': notFound((v) => [
    [`/teacher/students/${v.studentId}/credits`],
  ]),
  'GET /teacher/students/:id/makeups': notFound((v) => [
    [`/teacher/students/${v.studentId}/makeups`],
  ]),
  'POST /teacher/students/:id/makeups': notFound((v) => [
    [`/teacher/students/${v.studentId}/makeups`, { expiresAt: '2027-03-01T00:00:00Z' }],
  ]),
  'GET /teacher/students/:id/timeline': notFound((v) => [
    [`/teacher/students/${v.studentId}/timeline`],
  ]),
  'GET /teacher/students/:id/summary': notFound((v) => [
    [`/teacher/students/${v.studentId}/summary`],
  ]),
  'GET /teacher/students/:id/billing': notFound((v) => [
    [`/teacher/students/${v.studentId}/billing`],
  ]),
  'GET /teacher/contracts/:id': notFound((v) => [[`/teacher/contracts/${v.contract.id}`]]),
  'PATCH /teacher/contracts/:id': notFound((v) => [
    [`/teacher/contracts/${v.contract.id}`, { priceCents: 1 }],
  ]),
  'POST /teacher/contracts/:id/pauses': notFound((v) => [
    [
      `/teacher/contracts/${v.contract.id}/pauses`,
      { fromDate: '2027-04-01', untilDate: '2027-04-02' },
    ],
  ]),
  'DELETE /teacher/contracts/:id/pauses/:pauseId': notFound((v, i) => [
    [`/teacher/contracts/${v.contract.id}/pauses/${v.pause.id}`],
    [`/teacher/contracts/${i.contract.id}/pauses/${v.pause.id}`],
  ]),
  'POST /teacher/contracts/:id/packs': notFound((v) => [
    [`/teacher/contracts/${v.contract.id}/packs`, { purchasedOn: '2027-01-15' }],
  ]),
  'GET /teacher/lessons': isolated(`/teacher/lessons?${RANGE}`),
  'GET /teacher/lessons/pending-confirmation': isolated('/teacher/lessons/pending-confirmation'),
  'POST /teacher/lessons': notFound((v) => [
    [
      '/teacher/lessons',
      { studentId: v.studentId, startsAt: '2027-02-01T12:00:00Z', durationMin: 60 },
    ],
  ]),
  'PATCH /teacher/lessons/:id': notFound((v) => [
    [`/teacher/lessons/${v.lesson.id}`, { durationMin: 30 }],
  ]),
  'POST /teacher/lessons/:id/cancel': notFound((v) => [
    [`/teacher/lessons/${v.lesson.id}/cancel`, {}],
  ]),
  'POST /teacher/lessons/:id/complete': notFound((v) => [
    [`/teacher/lessons/${v.lesson.id}/complete`],
  ]),
  'POST /teacher/lessons/:id/no-show': notFound((v) => [
    [`/teacher/lessons/${v.lesson.id}/no-show`],
  ]),
  'GET /teacher/lessons/:id/log': notFound((v) => [[`/teacher/lessons/${v.lesson.id}/log`]]),
  'PUT /teacher/lessons/:id/log': notFound((v) => [
    [`/teacher/lessons/${v.lesson.id}/log`, { items: [] }],
  ]),
  'DELETE /teacher/makeups/:id': notFound((v) => [[`/teacher/makeups/${v.makeup.id}`]]),
  'GET /teacher/materials': isolated('/teacher/materials'),
  'POST /teacher/materials': notFound((v) => [
    [
      '/teacher/materials',
      { kind: 'link', title: 'x', url: 'https://a.test', studentId: v.studentId },
    ],
    [
      '/teacher/materials',
      { kind: 'link', title: 'x', url: 'https://a.test', lessonId: v.lesson.id },
    ],
  ]),
  'DELETE /teacher/materials/:id': notFound((v) => [[`/teacher/materials/${v.material.id}`]]),
  'GET /teacher/materials/:id/download': notFound((v) => [
    [`/teacher/materials/${v.material.id}/download`],
  ]),
  'GET /teacher/charges': isolated('/teacher/charges'),
  'POST /teacher/charges': notFound((v) => [
    [
      '/teacher/charges',
      { studentId: v.studentId, amountCents: 100, dueOn: '2027-02-01', description: 'x' },
    ],
  ]),
  'POST /teacher/charges/:id/mark-paid': notFound((v) => [
    [`/teacher/charges/${v.charge.id}/mark-paid`, {}],
  ]),
  'POST /teacher/charges/:id/cancel': notFound((v) => [[`/teacher/charges/${v.charge.id}/cancel`]]),
  'GET /teacher/share/lesson-summary/:lessonId': notFound((v) => [
    [`/teacher/share/lesson-summary/${v.lesson.id}`],
  ]),
  'GET /teacher/share/reminder/:lessonId': notFound((v) => [
    [`/teacher/share/reminder/${v.lesson.id}`],
  ]),
  'GET /teacher/share/makeup/:lessonId': notFound((v) => [
    [`/teacher/share/makeup/${v.lesson.id}`],
  ]),
  'GET /teacher/share/charge/:chargeId': notFound((v) => [
    [`/teacher/share/charge/${v.charge.id}`],
  ]),
  'GET /student/enrollments': { ...isolated('/student/enrollments'), asStudent: true },
  'GET /student/enrollments/:sid/overview': student(() => '/overview'),
  'GET /student/enrollments/:sid/lessons': student(() => '/lessons?scope=past'),
  'GET /student/enrollments/:sid/lessons/:lessonId': student((v) => `/lessons/${v.lesson.id}`),
  'POST /student/enrollments/:sid/lessons/:lessonId/cancel': student(
    (v) => `/lessons/${v.lesson.id}/cancel`,
    {},
  ),
  'GET /student/enrollments/:sid/vocabulary': student(() => '/vocabulary'),
  'GET /student/enrollments/:sid/homework': student(() => '/homework'),
  'GET /student/enrollments/:sid/progress': student(() => '/progress'),
  'GET /student/enrollments/:sid/materials': student(() => '/materials'),
  'GET /student/enrollments/:sid/materials/:id/download': student(
    (v) => `/materials/${v.material.id}/download`,
  ),
  'GET /student/enrollments/:sid/charges': student(() => '/charges'),
  'GET /student/enrollments/:sid/makeups': student(() => '/makeups'),
  'POST /student/enrollments/:sid/makeups': student(() => '/makeups', {
    startsAt: '2027-02-01T12:00:00Z',
  }),
  'GET /student/enrollments/:sid/makeup-slots': student(() => `/makeup-slots?${RANGE}`),
};

/** Routes with no way to name another tenant's data: they act on the session alone. */
const OWN = 'Acts only on the signed-in teacher; it takes no id of another record';
const ALLOWLIST: Record<string, string> = {
  'GET /teacher/profile': OWN,
  'GET /teacher/onboarding': `${OWN}; test/onboarding checks that tenants do not mix`,
  'PATCH /teacher/profile': OWN,
  'GET /teacher/policy': OWN,
  'PUT /teacher/policy': OWN,
  'GET /teacher/availability': OWN,
  'PUT /teacher/availability': OWN,
  'POST /teacher/students': `${OWN}; it creates a student of this teacher`,
  'POST /teacher/students/import': `${OWN}; the CSV rows create students of this teacher`,
  'POST /teacher/materials/upload-url': `${OWN}; the storage key is built from its id`,
  'GET /teacher/calendar': OWN,
  'PATCH /teacher/calendar': OWN,
  'DELETE /teacher/calendar': OWN,
  'GET /teacher/calendar/connect': OWN,
  'GET /teacher/calendar/callback': 'The signed state binds the callback to the signed-in teacher',
  'GET /teacher/payments/account': OWN,
  'POST /teacher/payments/account': OWN,
  'GET /teacher/subscription': OWN,
  'POST /teacher/subscription/cancel': OWN,
  'POST /teacher/subscription/checkout': OWN,
  'DELETE /teacher/account': `${OWN}; test/account checks that other tenants survive`,
  'DELETE /student/account': 'Deletes the signed-in user only; test/account covers it',
};

type Layer = { route?: { path: string; methods: Record<string, boolean> } };

function tenantRoutes(app: NestExpressApplication): string[] {
  const { router } = app.getHttpAdapter().getInstance() as { router: { stack: Layer[] } };
  return router.stack
    .flatMap(({ route }) => {
      const path = route?.path.replace(/^\/api\/v1/, '');
      if (!route || !path || !/^\/(teacher|student)(\/|$)/.test(path)) return [];
      return Object.keys(route.methods).map((method) => `${method.toUpperCase()} ${path}`);
    })
    .sort();
}

let app: NestExpressApplication;
let dataSource: DataSource;
let victim: Tenant;
let intruder: Tenant;

beforeAll(async () => {
  ({ app, dataSource } = await createTestApp());
  await truncateAll();
  victim = await seedTenant(app, dataSource);
  intruder = await seedTenant(app, dataSource);
});

afterAll(async () => {
  await app.close();
});

test('Deve ter cada rota de professor e aluno coberta por um teste entre tenants', () => {
  const listed = [...Object.keys(PROBES), ...Object.keys(ALLOWLIST)].sort();
  expect(tenantRoutes(app)).toEqual(listed);
});

test.each(Object.entries(PROBES))(
  'Não deve dar acesso a outro tenant em %s',
  async (route, probe) => {
    const method = route.split(' ')[0]!.toLowerCase() as Method;
    const agent = probe.asStudent ? intruder.studentAgent : intruder.agent;
    for (const [path, body] of probe.requests(victim, intruder)) {
      const response = await agent[method](`/api/v1${path}`).send(body);
      expect([path, response.status]).toEqual([path, probe.expect === 'notFound' ? 404 : 200]);
      if (probe.expect === 'isolated') {
        for (const id of [victim.teacherId, victim.studentId, victim.lesson.id, victim.charge.id]) {
          expect(response.text).not.toContain(id);
        }
      }
    }
  },
);
