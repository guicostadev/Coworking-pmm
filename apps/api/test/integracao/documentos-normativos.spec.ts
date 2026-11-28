import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';

describe('documentos normativos: Regimento e Termo (US1, FR-007)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'ana', perfis: ['Administrador'] });
    await amb.criarServidor({ usuario: 'bruno', perfis: ['Recepção'] });
  });

  const doc = (versao: string, vigenteDesde: string, texto = 'Texto do regimento') => ({
    tipo: 'REGIMENTO',
    identificacao: 'Decreto nº 1846/2026',
    versao,
    vigenteDesde,
    texto,
  });

  it('guarda o hash do texto e não devolve o texto', async () => {
    const ana = await amb.entrar('ana');
    const r = await ana
      .post('/api/v1/documentos-normativos')
      .send(doc('1', '2026-01-01'))
      .expect(201);
    expect(r.body.textoHash).toBe(createHash('sha256').update('Texto do regimento').digest('hex'));
    expect(JSON.stringify(r.body)).not.toContain('Texto do regimento');
  });

  it('a vigente é a de início mais recente já em vigor; versão futura ainda não vale', async () => {
    const ana = await amb.entrar('ana');
    await ana.post('/api/v1/documentos-normativos').send(doc('1', '2026-01-01')).expect(201);
    await ana
      .post('/api/v1/documentos-normativos')
      .send(doc('2', '2026-06-01', 'v2'))
      .expect(201);
    await ana
      .post('/api/v1/documentos-normativos')
      .send(doc('3', '2999-01-01', 'v3'))
      .expect(201);
    const r = await ana.get('/api/v1/documentos-normativos/vigentes?data=2026-07-01').expect(200);
    expect(r.body.REGIMENTO.versao).toBe('2');
    expect(r.body.TERMO_AUTORIZACAO).toBeNull();
  });

  it('versão duplicada do mesmo tipo é recusada', async () => {
    const ana = await amb.entrar('ana');
    await ana.post('/api/v1/documentos-normativos').send(doc('1', '2026-01-01')).expect(201);
    const r = await ana
      .post('/api/v1/documentos-normativos')
      .send(doc('1', '2026-02-01'))
      .expect(409);
    expect(r.body.erro.codigo).toBe('VERSAO_DUPLICADA');
  });

  it('Recepção consulta as vigentes mas não cadastra', async () => {
    const bruno = await amb.entrar('bruno');
    await bruno.get('/api/v1/documentos-normativos/vigentes').expect(200);
    await bruno.post('/api/v1/documentos-normativos').send(doc('1', '2026-01-01')).expect(403);
  });
});
