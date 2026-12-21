import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent';
import { HealthRegistry } from '../src/common/health';
import { createTestApp } from './utils';

describe('GET /api/v1/health', () => {
  let app: NestExpressApplication;
  let http: TestAgent;

  beforeAll(async () => {
    ({ app, http } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  test('Deve responder 200 com o banco de dados no ar', async () => {
    const response = await http.get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', info: { database: { status: 'up' } } });
  });

  test('Deve falhar com 503 quando uma verificação registrada está fora', async () => {
    app.get(HealthRegistry).register(() => ({ queue: { status: 'down' } }));
    const response = await http.get('/api/v1/health');
    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      status: 'error',
      info: { database: { status: 'up' } },
      error: { queue: { status: 'down' } },
    });
  });
});
