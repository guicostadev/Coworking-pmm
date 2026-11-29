import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { novoId } from '../../src/comum/ids.js';
import { ManutencaoRepository } from '../../src/modulos/manutencao/manutencao.repository.js';
import { ManutencaoService } from '../../src/modulos/manutencao/manutencao.service.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { aprovar, fixarHoje, HOJE, soltarHoje } from '../suporte/us3.js';
import { situacaoDe } from '../suporte/us4.js';
import {
  cenarioDecisoes,
  decidir,
  decisaoValida,
  liberarOutra,
  type CenarioDecisoes,
} from '../suporte/us5.js';

describe('descredenciamento e recurso (US5-c4, c5, FR-030)', () => {
  let amb: Ambiente;
  let manutencao: ManutencaoService;
  beforeAll(async () => {
    fixarHoje();
    amb = await iniciarAmbiente();
    manutencao = new ManutencaoService(
      new ManutencaoRepository(amb.prisma),
      amb.app.get(CanalEmail),
    );
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    fixarHoje();
    await amb.limpar();
  });

  const codigo = (r: { body: { erro: { codigo: string } } }) => r.body.erro.codigo;
  const descredenciar = (c: CenarioDecisoes, extra: Record<string, unknown> = {}) =>
    decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'DESCREDENCIAMENTO',
        alvo: { indicacaoId: c.indicacaoId },
        efeitoInicio: HOJE,
        ...extra,
      }),
    );
  const recurso = (c: CenarioDecisoes, id: string, extra: Record<string, unknown> = {}) =>
    c.eq.ana
      .post(`/api/v1/decisoes/${id}/recurso`)
      .send({ processoSei: '00000.000456/2026-22', protocoladoEm: '2026-03-12', ...extra });
  const julgar = (c: CenarioDecisoes, id: string, extra: Record<string, unknown> = {}) =>
    c.eq.ana.post(`/api/v1/decisoes/${id}/recurso/resultado`).send({
      resultado: 'PROVIDO',
      dataDecisao: '2026-03-18',
      fundamentacao: 'Recurso provido pela autoridade.',
      ...extra,
    });

  it('descredencia, libera a vaga e a ocupação e mostra o prazo de recurso em dias úteis (US5-c4)', async () => {
    const c = await cenarioDecisoes(amb, { vagas: 1 });
    // com 1 vaga ocupada, outra pessoa não entra
    const antes = await liberarOutra(amb, c, 2);
    expect(antes.aprovada.status).toBe(409);

    const r = await descredenciar(c).expect(201);
    // 10 dias úteis depois de 10/03 (terça): 24/03
    expect(r.body).toMatchObject({ tipo: 'DESCREDENCIAMENTO', prazoRecursoAte: '2026-03-24' });

    const s = await situacaoDe(c.eq.bruno, c.pessoaId);
    expect(s).toMatchObject({ liberado: false, situacao: 'DESCREDENCIADA' });
    expect(await amb.prisma.ocupacaoVigente.count({ where: { pessoaId: c.pessoaId } })).toBe(0);
    expect(
      (await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacaoId } })).ocupaVaga,
    ).toBe(false);

    // a vaga voltou: a outra pessoa agora é aprovada
    await aprovar(c.eq.rafael, antes.indicacaoId).expect(200);
  });

  it('o prazo de recurso pula fins de semana e feriados cadastrados', async () => {
    const c = await cenarioDecisoes(amb);
    await amb.prisma.feriado.create({
      data: {
        id: novoId(),
        data: new Date('2026-03-13'),
        descricao: 'Feriado de teste',
        abrangencia: 'MUNICIPAL',
      },
    });
    const r = await descredenciar(c).expect(201);
    expect(r.body.prazoRecursoAte).toBe('2026-03-25');

    const outra = await descredenciar(c, { intimacaoEm: '2026-03-16' }).expect(201);
    // 16/03 (segunda) + 10 dias úteis, pulando o feriado de 13/03 que já passou: 30/03
    expect(outra.body.prazoRecursoAte).toBe('2026-03-30');
  });

  it('com efeito futuro a pessoa mantém o acesso até a data; a vaga some na data, antes mesmo do worker', async () => {
    const c = await cenarioDecisoes(amb, { vagas: 1 });
    const outra = await liberarOutra(amb, c, 2);
    await descredenciar(c, { efeitoInicio: '2026-03-20' }).expect(201);
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(true);
    expect(
      (await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacaoId } })).ocupaVaga,
    ).toBe(true);

    fixarHoje('2026-03-20');
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).situacao).toBe('DESCREDENCIADA');
    // o worker ainda não rodou, mas a contagem já não considera a pessoa
    await aprovar(c.eq.rafael, outra.indicacaoId).expect(200);

    const r = await manutencao.aplicarEfeitosDeDecisoes('2026-03-20');
    expect(r.liberadas).toBeGreaterThanOrEqual(1);
    expect(await amb.prisma.ocupacaoVigente.count({ where: { pessoaId: c.pessoaId } })).toBe(0);
    expect(
      (await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacaoId } })).ocupaVaga,
    ).toBe(false);
    // idempotente
    expect((await manutencao.aplicarEfeitosDeDecisoes('2026-03-20')).liberadas).toBe(0);
  });

  it('recurso provido restabelece a situação, a ocupação e a vaga (US5-c5)', async () => {
    const c = await cenarioDecisoes(amb);
    const d = (await descredenciar(c).expect(201)).body;
    const rec = await recurso(c, d.id).expect(201);
    expect(rec.body).toMatchObject({ foraDoPrazo: false, resultado: 'PENDENTE' });

    // recurso pendente não restabelece
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).situacao).toBe('DESCREDENCIADA');

    await julgar(c, d.id).expect(200);
    expect(await situacaoDe(c.eq.bruno, c.pessoaId)).toMatchObject({
      liberado: true,
      situacao: 'ATIVA',
    });
    expect(await amb.prisma.ocupacaoVigente.count({ where: { pessoaId: c.pessoaId } })).toBe(1);
    expect(
      (await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacaoId } })).ocupaVaga,
    ).toBe(true);

    // o worker não reaplica um descredenciamento revertido
    expect((await manutencao.aplicarEfeitosDeDecisoes(HOJE)).liberadas).toBe(0);
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(true);
  });

  it('recurso não provido mantém a pessoa descredenciada', async () => {
    const c = await cenarioDecisoes(amb);
    const d = (await descredenciar(c).expect(201)).body;
    await recurso(c, d.id).expect(201);
    await julgar(c, d.id, { resultado: 'NAO_PROVIDO' }).expect(200);
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).situacao).toBe('DESCREDENCIADA');
    expect(await amb.prisma.ocupacaoVigente.count({ where: { pessoaId: c.pessoaId } })).toBe(0);
  });

  it('recurso provido depois do fim da vigência não restabelece (a vigência não continua)', async () => {
    const c = await cenarioDecisoes(amb, { fim: '2026-03-15' });
    const d = (await descredenciar(c).expect(201)).body;
    await recurso(c, d.id).expect(201);
    fixarHoje('2026-03-16');
    await julgar(c, d.id).expect(200);
    expect(await situacaoDe(c.eq.bruno, c.pessoaId)).toMatchObject({
      liberado: false,
      situacao: 'ENCERRADA',
    });
    expect(
      (await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacaoId } })).ocupaVaga,
    ).toBe(false);
  });

  it('recurso fora do prazo avisa e registra, sem bloquear', async () => {
    const c = await cenarioDecisoes(amb);
    const d = (await descredenciar(c).expect(201)).body;
    const r = await recurso(c, d.id, { protocoladoEm: '2026-03-25' }).expect(201);
    expect(r.body).toMatchObject({ foraDoPrazo: true, prazoRecursoAte: '2026-03-24' });
    expect(r.body.aviso).toMatch(/fora do prazo/i);
    const gravado = await amb.prisma.decisaoAdministrativa.findUniqueOrThrow({
      where: { id: r.body.id },
    });
    expect(gravado).toMatchObject({ foraDoPrazo: true, tipo: 'RECURSO', recursoDeId: d.id });

    // no último dia ainda está no prazo
    const c2 = await descredenciar(c, { dataDecisao: HOJE }).expect(201);
    const noPrazo = await recurso(c, c2.body.id, {
      processoSei: '00000.000789/2026-33',
      protocoladoEm: '2026-03-24',
    }).expect(201);
    expect(noPrazo.body.foraDoPrazo).toBe(false);
  });

  it('valida o uso do recurso: só em descredenciamento, um pendente por vez, resultado só uma vez', async () => {
    const c = await cenarioDecisoes(amb);
    const adv = (
      await decidir(
        c.eq.ana,
        decisaoValida({ tipo: 'ADVERTENCIA', alvo: { indicacaoId: c.indicacaoId } }),
      ).expect(201)
    ).body;
    await recurso(c, adv.id)
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('DECISAO_NAO_E_DESCREDENCIAMENTO'));
    await recurso(c, 'nao-existe').expect(404);

    const d = (await descredenciar(c).expect(201)).body;
    await julgar(c, d.id)
      .expect(404)
      .expect((r) => expect(codigo(r)).toBe('RECURSO_NAO_ENCONTRADO'));
    await recurso(c, d.id).expect(201);
    await recurso(c, d.id)
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('RECURSO_JA_REGISTRADO'));
    await recurso(c, d.id, { processoSei: '' }).expect(400);
    await julgar(c, d.id, { resultado: 'TALVEZ' }).expect(400);
    await julgar(c, d.id).expect(200);
    await julgar(c, d.id)
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('RECURSO_JA_JULGADO'));
  });

  it('o log registra descredenciamento, recurso e resultado', async () => {
    const c = await cenarioDecisoes(amb);
    const d = (await descredenciar(c).expect(201)).body;
    await recurso(c, d.id).expect(201);
    await julgar(c, d.id).expect(200);
    const acoes = (await amb.prisma.registroAuditoria.findMany()).map((x) => x.acao);
    expect(acoes).toEqual(
      expect.arrayContaining([
        'decisao.registrar',
        'decisao.recurso_registrar',
        'decisao.recurso_resultado',
      ]),
    );
  });
});
