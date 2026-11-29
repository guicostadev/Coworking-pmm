import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { fixarHoje, HOJE, soltarHoje } from '../suporte/us3.js';
import { situacaoDe } from '../suporte/us4.js';
import {
  cenarioDecisoes,
  decidir,
  decisaoValida,
  liberarOutra,
  type CenarioDecisoes,
} from '../suporte/us5.js';

describe('revogação e campos obrigatórios (US5-c6, c7, FR-031, FR-032, SC-005)', () => {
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
    fixarHoje();
    await amb.limpar();
  });

  const codigo = (r: { body: { erro: { codigo: string } } }) => r.body.erro.codigo;
  const revogar = (c: CenarioDecisoes, extra: Record<string, unknown> = {}) =>
    decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'REVOGACAO',
        alvo: { autorizacaoId: c.a.id },
        efeitoInicio: HOJE,
        fundamentacao: 'Interesse público: a área será reformada (art. 28).',
        ...extra,
      }),
    );

  it('revoga a autorização por interesse público e todos ficam sem acesso e sem vaga (US5-c6)', async () => {
    const c = await cenarioDecisoes(amb);
    const outra = await liberarOutra(amb, c, 2);
    expect(outra.aprovada.status).toBe(200);

    const r = await revogar(c).expect(201);
    expect(r.body).toMatchObject({ tipo: 'REVOGACAO', autorizacaoId: c.a.id, indicacaoId: null });

    for (const pessoaId of [c.pessoaId, outra.pessoaId]) {
      expect(await situacaoDe(c.eq.bruno, pessoaId)).toMatchObject({
        liberado: false,
        situacao: 'REVOGADA',
      });
    }
    expect(await amb.prisma.ocupacaoVigente.count()).toBe(0);
    expect(await amb.prisma.indicacao.count({ where: { ocupaVaga: true } })).toBe(0);
  });

  it('a revogação com data futura vale a partir da data', async () => {
    const c = await cenarioDecisoes(amb);
    await revogar(c, { efeitoInicio: '2026-04-01' }).expect(201);
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(true);
    fixarHoje('2026-04-01');
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).situacao).toBe('REVOGADA');
  });

  it('autorização revogada não pode ser renovada', async () => {
    const c = await cenarioDecisoes(amb);
    await revogar(c).expect(201);
    await c.eq.rafael
      .post(`/api/v1/autorizacoes/${c.a.id}/renovacao`)
      .send({ novoFim: '2026-12-31' })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('AUTORIZACAO_REVOGADA'));
  });

  it('a renovação deixa de fora quem foi descredenciado', async () => {
    const c = await cenarioDecisoes(amb);
    const outra = await liberarOutra(amb, c, 2);
    await decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'DESCREDENCIAMENTO',
        alvo: { indicacaoId: outra.indicacaoId },
        efeitoInicio: HOJE,
      }),
    ).expect(201);
    const r = await c.eq.rafael
      .post(`/api/v1/autorizacoes/${c.a.id}/renovacao`)
      .send({ novoFim: '2026-12-31' })
      .expect(201);
    const copiadas = await amb.prisma.indicacao.findMany({ where: { autorizacaoId: r.body.id } });
    expect(copiadas.map((i) => i.pessoaId)).toEqual([c.pessoaId]);
  });

  it('sem processo SEI, autoridade, data ou fundamentação a decisão não salva (US5-c7)', async () => {
    const c = await cenarioDecisoes(amb);
    for (const campo of ['processoSei', 'autoridade', 'dataDecisao', 'fundamentacao']) {
      for (const valor of [undefined, '', '   ']) {
        const r = await decidir(
          c.eq.ana,
          decisaoValida({ alvo: { indicacaoId: c.indicacaoId }, [campo]: valor }),
        );
        // data em branco não é data válida: 400 por formato; as demais, pelo campo obrigatório
        expect(r.status).toBe(400);
        if (campo !== 'dataDecisao' || valor === undefined) {
          expect(codigo(r)).toBe('CAMPOS_OBRIGATORIOS_DA_DECISAO');
          expect(Object.keys(r.body.erro.campos ?? {})).toContain(campo);
        }
      }
    }
    expect(await amb.prisma.decisaoAdministrativa.count()).toBe(0);
    expect(await amb.prisma.registroAuditoria.count({ where: { acao: 'decisao.registrar' } })).toBe(
      0,
    );
  });

  it('informa todos os campos que faltam de uma vez', async () => {
    const c = await cenarioDecisoes(amb);
    const r = await decidir(c.eq.ana, {
      tipo: 'DESCREDENCIAMENTO',
      alvo: { indicacaoId: c.indicacaoId },
    }).expect(400);
    expect(codigo(r)).toBe('CAMPOS_OBRIGATORIOS_DA_DECISAO');
    expect(Object.keys(r.body.erro.campos).sort()).toEqual([
      'autoridade',
      'dataDecisao',
      'efeitoInicio',
      'fundamentacao',
      'processoSei',
    ]);
  });

  it('exige a data de efeito em suspensão, descredenciamento e revogação, mas não na advertência', async () => {
    const c = await cenarioDecisoes(amb);
    await decidir(c.eq.ana, decisaoValida({ alvo: { indicacaoId: c.indicacaoId } })).expect(201);
    await decidir(
      c.eq.ana,
      decisaoValida({ tipo: 'DESCREDENCIAMENTO', alvo: { indicacaoId: c.indicacaoId } }),
    ).expect(400);
    await revogar(c, { efeitoInicio: undefined }).expect(400);
    await decidir(
      c.eq.ana,
      decisaoValida({ tipo: 'SUSPENSAO', alvo: { indicacaoId: c.indicacaoId }, suspensaoDias: 10 }),
    ).expect(400);
  });

  it('confere o alvo: pessoa para advertência/suspensão/descredenciamento, autorização para revogação', async () => {
    const c = await cenarioDecisoes(amb);
    await decidir(c.eq.ana, decisaoValida({ alvo: { autorizacaoId: c.a.id } })).expect(400);
    await decidir(c.eq.ana, decisaoValida({ alvo: {} })).expect(400);
    await revogar(c, { alvo: { indicacaoId: c.indicacaoId } }).expect(400);
    await decidir(c.eq.ana, decisaoValida({ alvo: { indicacaoId: 'nao-existe' } })).expect(404);
    await revogar(c, { alvo: { autorizacaoId: 'nao-existe' } }).expect(404);
    expect(await amb.prisma.decisaoAdministrativa.count()).toBe(0);
  });

  it('o sistema não aplica nada por conta própria: sem decisão registrada, o acesso não muda', async () => {
    const c = await cenarioDecisoes(amb);
    fixarHoje('2026-05-01');
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(true);
    expect(await amb.prisma.decisaoAdministrativa.count()).toBe(0);
  });
});
