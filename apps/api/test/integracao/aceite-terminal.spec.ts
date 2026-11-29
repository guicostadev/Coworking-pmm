import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  cenarioAceite,
  fixarHoje,
  soltarHoje,
  ultimoCodigoEnviado,
} from '../suporte/us3.js';

describe('aceite eletrônico no terminal (US3-c3, FR-020)', () => {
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

  const inicio = (a: Awaited<ReturnType<typeof cenarioAceite>>) =>
    a.carla.post(`/api/v1/indicacoes/${a.indicacao.id}/aceite-terminal/inicio`);
  const confirmar = (
    a: Awaited<ReturnType<typeof cenarioAceite>>,
    corpo: Record<string, unknown>,
  ) => a.carla.post(`/api/v1/indicacoes/${a.indicacao.id}/aceite-terminal/confirmacao`).send(corpo);
  const situacao = async (a: Awaited<ReturnType<typeof cenarioAceite>>) =>
    (await a.bruno.get(`/api/v1/pessoas/${a.pessoa}/situacao`).expect(200)).body;

  async function aprovada(opcoes: { menor?: boolean } = {}) {
    const a = await cenarioAceite(amb, opcoes);
    await aprovar(a.rafael, a.indicacao.id).expect(200);
    return a;
  }

  it('envia o código por e-mail, devolve as versões e o textoHash e libera o acesso ao confirmar', async () => {
    const a = await aprovada();
    const r = await inicio(a).expect(200);
    expect(r.body).toMatchObject({
      regimento: { id: a.docs.regimentoId },
      termo: { id: a.docs.termoId },
    });
    expect(r.body.textoHash).toMatch(/^[0-9a-f]{64}$/);
    const codigo = await ultimoCodigoEnviado(amb);
    expect(JSON.stringify(r.body)).not.toContain(codigo);
    const email = amb.app.get(CanalEmail).enviadas.at(-1)!;
    expect(email.para).toBe('marina1@exemplo.gov.br');

    const c = await confirmar(a, { codigo, textoHash: r.body.textoHash }).expect(201);
    expect(c.body).toMatchObject({ situacao: 'VALIDO', forma: 'ELETRONICO_TERMINAL' });

    const aceite = await amb.prisma.aceite.findFirstOrThrow({
      where: { indicacaoId: a.indicacao.id },
    });
    expect(aceite).toMatchObject({
      regimentoId: a.docs.regimentoId,
      termoId: a.docs.termoId,
      forma: 'ELETRONICO_TERMINAL',
      situacao: 'VALIDO',
      responsavelLegalAceite: false,
    });
    expect(aceite.conduzidoPor).not.toBeNull();
    expect(aceite.codigoConfirmacaoHash).toMatch(/^[0-9a-f]{64}$/);
    expect(aceite.codigoConfirmacaoHash).not.toContain(codigo);

    expect(await situacao(a)).toMatchObject({ liberado: true, rotulo: 'Acesso liberado' });
  });

  it('o aceite fica no log de auditoria, sem o código', async () => {
    const a = await aprovada();
    const r = await inicio(a).expect(200);
    const codigo = await ultimoCodigoEnviado(amb);
    await confirmar(a, { codigo, textoHash: r.body.textoHash }).expect(201);
    const logs = await amb.prisma.registroAuditoria.findMany({
      where: { acao: 'aceite.registrar' },
    });
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs[0])).not.toContain(codigo);
  });

  it('só quem tem a permissão registra o aceite no terminal (403 para Recepção e Autorizador)', async () => {
    const a = await aprovada();
    await a.bruno.post(`/api/v1/indicacoes/${a.indicacao.id}/aceite-terminal/inicio`).expect(403);
    await a.rafael.post(`/api/v1/indicacoes/${a.indicacao.id}/aceite-terminal/inicio`).expect(403);
  });

  it('indicação que não foi aprovada não inicia o aceite (INDICACAO_NAO_APROVADA)', async () => {
    const a = await cenarioAceite(amb);
    const r = await inicio(a).expect(422);
    expect(r.body.erro.codigo).toBe('INDICACAO_NAO_APROVADA');
  });

  it('indicação inexistente devolve 404', async () => {
    const a = await aprovada();
    await a.carla.post('/api/v1/indicacoes/nao-existe/aceite-terminal/inicio').expect(404);
  });

  it('código errado: CODIGO_INVALIDO; na quinta falha trava com 429, mesmo com o código certo', async () => {
    const a = await aprovada();
    const r = await inicio(a).expect(200);
    const codigo = await ultimoCodigoEnviado(amb);
    const errado = codigo === '000000' ? '111111' : '000000';
    for (let n = 1; n <= 4; n++) {
      const e = await confirmar(a, { codigo: errado, textoHash: r.body.textoHash }).expect(422);
      expect(e.body.erro.codigo).toBe('CODIGO_INVALIDO');
    }
    const quinta = await confirmar(a, { codigo: errado, textoHash: r.body.textoHash });
    expect(quinta.status).toBe(429);
    expect(quinta.body.erro.codigo).toBe('TENTATIVAS_ESGOTADAS');
    const certo = await confirmar(a, { codigo, textoHash: r.body.textoHash }).expect(429);
    expect(certo.body.erro.codigo).toBe('TENTATIVAS_ESGOTADAS');
    expect(await amb.prisma.aceite.count()).toBe(0);
    // Pedir um novo código recomeça a contagem.
    const novo = await inicio(a).expect(200);
    const codigo2 = await ultimoCodigoEnviado(amb);
    await confirmar(a, { codigo: codigo2, textoHash: novo.body.textoHash }).expect(201);
  });

  it('código expirado após 10 minutos (CODIGO_EXPIRADO)', async () => {
    const a = await aprovada();
    const r = await inicio(a).expect(200);
    const codigo = await ultimoCodigoEnviado(amb);
    const registro = await amb.prisma.codigoConfirmacao.findFirstOrThrow({
      where: { usadoEm: null },
      orderBy: { criadoEm: 'desc' },
    });
    const dezMin = 10 * 60 * 1000;
    expect(registro.expiraEm.getTime() - registro.criadoEm.getTime()).toBeLessThanOrEqual(
      dezMin + 1000,
    );
    await amb.prisma.codigoConfirmacao.update({
      where: { id: registro.id },
      data: { expiraEm: new Date(Date.now() - 1000) },
    });
    const e = await confirmar(a, { codigo, textoHash: r.body.textoHash }).expect(422);
    expect(e.body.erro.codigo).toBe('CODIGO_EXPIRADO');
  });

  it('o código vale uma vez só; um novo pedido invalida o anterior', async () => {
    const a = await aprovada();
    const r1 = await inicio(a).expect(200);
    const codigo1 = await ultimoCodigoEnviado(amb);
    const r2 = await inicio(a).expect(200);
    const codigo2 = await ultimoCodigoEnviado(amb);
    if (codigo1 !== codigo2) {
      const velho = await confirmar(a, { codigo: codigo1, textoHash: r1.body.textoHash }).expect(
        422,
      );
      expect(velho.body.erro.codigo).toBe('CODIGO_INVALIDO');
    }
    await confirmar(a, { codigo: codigo2, textoHash: r2.body.textoHash }).expect(201);
    const repetido = await confirmar(a, { codigo: codigo2, textoHash: r2.body.textoHash });
    expect(repetido.status).toBeGreaterThanOrEqual(400);
    expect(await amb.prisma.aceite.count()).toBe(1);
  });

  it('corpo inválido (código sem 6 dígitos) é recusado com ENTRADA_INVALIDA', async () => {
    const a = await aprovada();
    const r = await inicio(a).expect(200);
    const e = await confirmar(a, { codigo: '12', textoHash: r.body.textoHash }).expect(400);
    expect(e.body.erro.codigo).toBe('ENTRADA_INVALIDA');
  });

  it('nova versão publicada depois do início: VERSAO_MUDOU, e o aceite não é gravado', async () => {
    const a = await aprovada();
    const r = await inicio(a).expect(200);
    const codigo = await ultimoCodigoEnviado(amb);
    await a.ana
      .post('/api/v1/documentos-normativos')
      .send({
        tipo: 'REGIMENTO',
        identificacao: 'Decreto novo',
        versao: '2',
        vigenteDesde: '2026-03-01',
        texto: 'versão 2',
      })
      .expect(201);
    const e = await confirmar(a, { codigo, textoHash: r.body.textoHash }).expect(409);
    expect(e.body.erro.codigo).toBe('VERSAO_MUDOU');
    expect(await amb.prisma.aceite.count()).toBe(0);
  });

  it('aceite das versões vigentes já registrado: ACEITE_JA_REGISTRADO', async () => {
    const a = await aprovada();
    const r = await inicio(a).expect(200);
    await confirmar(a, {
      codigo: await ultimoCodigoEnviado(amb),
      textoHash: r.body.textoHash,
    }).expect(201);
    const e = await inicio(a).expect(409);
    expect(e.body.erro.codigo).toBe('ACEITE_JA_REGISTRADO');
  });

  it('falha no envio do e-mail: ENVIO_EMAIL_FALHOU e nenhum código fica valendo', async () => {
    const a = await aprovada();
    const espiao = vi
      .spyOn(amb.app.get(CanalEmail), 'enviar')
      .mockRejectedValueOnce(new Error('smtp'));
    const e = await inicio(a).expect(502);
    expect(e.body.erro.codigo).toBe('ENVIO_EMAIL_FALHOU');
    espiao.mockRestore();
    expect(await amb.prisma.codigoConfirmacao.count({ where: { usadoEm: null } })).toBe(0);
  });

  describe('menor de 18 anos (aceite do responsável legal)', () => {
    it('exige a confirmação do responsável; com ela o aceite registra responsavelLegalAceite', async () => {
      const a = await aprovada({ menor: true });
      const r = await inicio(a).expect(200);
      const codigo = await ultimoCodigoEnviado(amb);
      const sem = await confirmar(a, { codigo, textoHash: r.body.textoHash }).expect(422);
      expect(sem.body.erro.codigo).toBe('RESPONSAVEL_LEGAL_OBRIGATORIO');
      expect(await amb.prisma.aceite.count()).toBe(0);

      await confirmar(a, {
        codigo,
        textoHash: r.body.textoHash,
        responsavelLegalConfirmou: true,
      }).expect(201);
      const aceite = await amb.prisma.aceite.findFirstOrThrow();
      expect(aceite.responsavelLegalAceite).toBe(true);
    });

    it('a falta da confirmação não gasta o código nem as tentativas', async () => {
      const a = await aprovada({ menor: true });
      const r = await inicio(a).expect(200);
      const codigo = await ultimoCodigoEnviado(amb);
      for (let n = 0; n < 6; n++) {
        await confirmar(a, { codigo, textoHash: r.body.textoHash }).expect(422);
      }
      await confirmar(a, {
        codigo,
        textoHash: r.body.textoHash,
        responsavelLegalConfirmou: true,
      }).expect(201);
    });
  });
});
