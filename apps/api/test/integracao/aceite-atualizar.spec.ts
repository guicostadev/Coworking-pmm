import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  cenarioAceite,
  fixarHoje,
  soltarHoje,
  ultimoCodigoEnviado,
} from '../suporte/us3.js';

describe('aceite a atualizar (US3, FR-020, FR-022)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    fixarHoje();
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    await amb.limpar();
    amb.app.get(CanalEmail).enviadas.length = 0;
  });

  it('nova versão mantém "Acesso liberado" com aviso; novo aceite pelo terminal limpa o aviso', async () => {
    const a = await cenarioAceite(amb);
    await aprovar(a.rafael, a.indicacao.id).expect(200);
    const base = `/api/v1/indicacoes/${a.indicacao.id}/aceite-terminal`;
    const situacao = async () =>
      (await a.bruno.get(`/api/v1/pessoas/${a.pessoa}/situacao`).expect(200)).body;

    const i1 = await a.carla.post(`${base}/inicio`).expect(200);
    await a.carla
      .post(`${base}/confirmacao`)
      .send({ codigo: await ultimoCodigoEnviado(amb), textoHash: i1.body.textoHash })
      .expect(201);
    expect(await situacao()).toMatchObject({ liberado: true, aceiteAtualizar: false });

    await a.ana
      .post('/api/v1/documentos-normativos')
      .send({
        tipo: 'TERMO_AUTORIZACAO',
        identificacao: 'Termo novo',
        versao: '2',
        vigenteDesde: '2026-03-01',
        texto: 'termo v2',
      })
      .expect(201);
    expect(await situacao()).toMatchObject({ liberado: true, aceiteAtualizar: true });

    const i2 = await a.carla.post(`${base}/inicio`).expect(200);
    expect(i2.body.textoHash).not.toBe(i1.body.textoHash);
    await a.carla
      .post(`${base}/confirmacao`)
      .send({ codigo: await ultimoCodigoEnviado(amb), textoHash: i2.body.textoHash })
      .expect(201);
    expect(await situacao()).toMatchObject({ liberado: true, aceiteAtualizar: false });
    expect(await amb.prisma.aceite.count({ where: { situacao: 'VALIDO' } })).toBe(2);
  });
});
