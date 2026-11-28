import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.factory.js';

describe('GET /api/v1/saude', () => {
  let app: NestExpressApplication;
  beforeAll(async () => {
    process.env.LOG_NIVEL = 'silent';
    app = await criarApp();
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });

  it('responde ok sem expor tecnologia', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/saude').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('envia cabeçalhos de segurança (helmet)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/saude');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
