import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';

describe('GET /api/v1/saude', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    await amb.fechar();
  });

  it('responde ok sem login e sem expor tecnologia', async () => {
    const res = await amb.http().get('/api/v1/saude').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('envia cabeçalhos de segurança (helmet)', async () => {
    const res = await amb.http().get('/api/v1/saude');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
