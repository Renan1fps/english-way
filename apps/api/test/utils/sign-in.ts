import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { FACTORY_PASSWORD } from '../factories/user.factory';

/** A client of its own, with the session of a user made by the user factory. */
export async function signIn(app: NestExpressApplication, email: string) {
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/v1/auth/login').send({ email, password: FACTORY_PASSWORD }).expect(204);
  return agent;
}
