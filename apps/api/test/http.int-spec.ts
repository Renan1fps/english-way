import { Body, Controller, Get, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, ValidateNested } from 'class-validator';
import type TestAgent from 'supertest/lib/agent';
import { Public } from '../src/common/auth';
import { AppConfig } from '../src/common/config';
import { ProblemException } from '../src/common/errors';
import { createTestApp } from './utils';

class ItemDto {
  @IsInt()
  quantity!: number;
}

class ProbeDto {
  @IsEmail()
  email!: string;

  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items!: ItemDto[];
}

@Public()
@Controller('probe')
class ProbeController {
  @Get('problem')
  problem(): never {
    throw new ProblemException(422, 'X', 'Not allowed');
  }

  @Get('crash')
  crash(): never {
    throw new Error('database password is hunter2');
  }

  @Post()
  echo(@Body() body: ProbeDto) {
    return { email: body.email, isDto: body instanceof ProbeDto };
  }
}

describe('Comportamento HTTP da aplicação', () => {
  let app: NestExpressApplication;
  let http: TestAgent;

  beforeAll(async () => {
    ({ app, http } = await createTestApp({ controllers: [ProbeController] }));
  });

  afterAll(async () => {
    await app.close();
  });

  test('Deve responder uma ProblemException como problem+json', async () => {
    const response = await http.get('/api/v1/probe/problem');
    expect(response.status).toBe(422);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Unprocessable Entity',
      status: 422,
      code: 'X',
      detail: 'Not allowed',
    });
  });

  test('Deve entregar o corpo validado como instância do DTO', async () => {
    const response = await http.post('/api/v1/probe').send({ email: 'ana@example.com', items: [] });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ email: 'ana@example.com', isDto: true });
  });

  test('Não deve aceitar campos inválidos ou desconhecidos', async () => {
    const response = await http
      .post('/api/v1/probe')
      .send({ email: 'nope', items: [{ quantity: 'two' }], admin: true });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        { field: 'admin', messages: ['property admin should not exist'] },
        { field: 'email', messages: ['email must be an email'] },
        { field: 'items.0.quantity', messages: ['quantity must be an integer number'] },
      ]),
    );
  });

  test('Não deve aceitar um JSON malformado', async () => {
    const response = await http
      .post('/api/v1/probe')
      .set('content-type', 'application/json')
      .send('{"email":');
    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body.code).toBe('BAD_REQUEST');
  });

  test('Não deve aceitar um corpo grande demais', async () => {
    const response = await http.post('/api/v1/probe').send({ email: 'a'.repeat(200_000) });
    expect(response.status).toBe(413);
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  test('Não deve expor o motivo de um erro inesperado', async () => {
    const response = await http.get('/api/v1/probe/crash');
    expect(response.status).toBe(500);
    expect(response.body.code).toBe('INTERNAL');
    expect(response.text).not.toContain('hunter2');
  });

  test('Deve responder 404 como problem+json para uma rota desconhecida', async () => {
    const response = await http.get('/api/v1/nothing');
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });

  test('Deve devolver o x-request-id recebido e os cabeçalhos de segurança, sem CORS', async () => {
    const response = await http
      .get('/api/v1/health')
      .set('x-request-id', 'req-123')
      .set('origin', 'https://elsewhere.example');
    expect(response.headers['x-request-id']).toBe('req-123');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('Deve publicar o documento OpenAPI com caminhos relativos a /api/v1', async () => {
    const response = await http.get('/api/v1/docs-json');
    expect(response.status).toBe(200);
    expect(response.body.servers).toEqual([{ url: '/api/v1' }]);
    expect(Object.keys(response.body.paths)).toContain('/health');
    await http.get('/api/v1/docs').expect(200);
  });

  test('Não deve publicar a documentação em produção', async () => {
    const isProduction = jest
      .spyOn(AppConfig.prototype, 'isProduction', 'get')
      .mockReturnValue(true);
    const production = await createTestApp();
    try {
      await production.http.get('/api/v1/docs-json').expect(404);
      await production.http.get('/api/v1/docs').expect(404);
    } finally {
      isProduction.mockRestore();
      await production.app.close();
    }
  });
});
