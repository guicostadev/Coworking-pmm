import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { fixarHoje, HOJE, soltarHoje } from '../suporte/us3.js';
import { situacaoDe } from '../suporte/us4.js';
import { cenarioDecisoes, decidir, decisaoValida, type CenarioDecisoes } from '../suporte/us5.js';

describe('advertência e suspensão (US5-c1 a c3, FR-028, FR-029)', () => {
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
  const suspender = (c: CenarioDecisoes, extra: Record<string, unknown>) =>
    decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'SUSPENSAO',
        alvo: { indicacaoId: c.indicacaoId },
        efeitoInicio: HOJE,
        suspensaoDias: 10,
        ...extra,
      }),
    );

  it('advertência fica no histórico e não muda o acesso (US5-c1)', async () => {
    const c = await cenarioDecisoes(amb);
    const r = await decidir(
      c.eq.ana,
      decisaoValida({ tipo: 'ADVERTENCIA', alvo: { indicacaoId: c.indicacaoId } }),
    ).expect(201);
    expect(r.body).toMatchObject({
      tipo: 'ADVERTENCIA',
      indicacaoId: c.indicacaoId,
      processoSei: '00000.000123/2026-11',
      dataDecisao: HOJE,
    });
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(true);

    const hist = await c.eq.ana.get(`/api/v1/decisoes?pessoaId=${c.pessoaId}`).expect(200);
    expect(hist.body).toHaveLength(1);
    expect(hist.body[0]).toMatchObject({ id: r.body.id, tipo: 'ADVERTENCIA' });
  });

  it('suspensão de 10 dias bloqueia no período e devolve o acesso no dia seguinte (US5-c2)', async () => {
    const c = await cenarioDecisoes(amb);
    await suspender(c, { efeitoInicio: '2026-03-10' }).expect(201);

    let s = await situacaoDe(c.eq.bruno, c.pessoaId);
    expect(s).toMatchObject({ liberado: false, situacao: 'SUSPENSA' });
    expect((await c.eq.bruno.get(`/api/v1/pessoas/${c.pessoaId}/situacao`)).body).toMatchObject({
      motivo: 'Acesso suspenso até 2026-03-19',
      mudaEm: '2026-03-20',
    });

    fixarHoje('2026-03-19');
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(false);
    fixarHoje('2026-03-20');
    s = await situacaoDe(c.eq.bruno, c.pessoaId);
    expect(s).toMatchObject({ liberado: true, situacao: 'ATIVA' });
  });

  it('suspensão com início futuro só bloqueia a partir da data', async () => {
    const c = await cenarioDecisoes(amb);
    await suspender(c, { efeitoInicio: '2026-03-15', suspensaoDias: 5 }).expect(201);
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(true);
    fixarHoje('2026-03-15');
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).situacao).toBe('SUSPENSA');
    fixarHoje('2026-03-19');
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).situacao).toBe('SUSPENSA');
    fixarHoje('2026-03-20');
    expect((await situacaoDe(c.eq.bruno, c.pessoaId)).liberado).toBe(true);
  });

  it('só aceita de 5 a 30 dias (US5-c3)', async () => {
    const c = await cenarioDecisoes(amb);
    for (const dias of [3, 4, 31, 0, -5]) {
      await suspender(c, { suspensaoDias: dias })
        .expect(422)
        .expect((r) => expect(codigo(r)).toBe('SUSPENSAO_FORA_DO_INTERVALO'));
    }
    await suspender(c, { suspensaoDias: 7.5 }).expect(400);
    await suspender(c, { suspensaoDias: undefined })
      .expect(400)
      .expect((r) => expect(codigo(r)).toBe('CAMPOS_OBRIGATORIOS_DA_DECISAO'));
    expect(await amb.prisma.decisaoAdministrativa.count()).toBe(0);

    await suspender(c, { suspensaoDias: 5 }).expect(201);
    await suspender(c, { suspensaoDias: 30, efeitoInicio: '2026-06-01' }).expect(201);
  });

  it('suspensão que passa do fim da vigência não a prorroga', async () => {
    const c = await cenarioDecisoes(amb, { fim: '2026-03-15' });
    await suspender(c, { suspensaoDias: 30 }).expect(201);

    fixarHoje('2026-03-16');
    const s = await situacaoDe(c.eq.bruno, c.pessoaId);
    expect(s).toMatchObject({ liberado: false, situacao: 'ENCERRADA' });
    expect(s.vigencia?.fim).toBe('2026-03-15');
    const a = await amb.prisma.autorizacao.findUniqueOrThrow({ where: { id: c.a.id } });
    expect(a.fim.toISOString().slice(0, 10)).toBe('2026-03-15');
  });

  it('suspensão não libera a vaga nem a ocupação da pessoa', async () => {
    const c = await cenarioDecisoes(amb);
    await suspender(c, {}).expect(201);
    const ind = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacaoId } });
    expect(ind.ocupaVaga).toBe(true);
    expect(await amb.prisma.ocupacaoVigente.count({ where: { pessoaId: c.pessoaId } })).toBe(1);
  });

  it('só quem tem registrar_decisao registra; tudo fica no log sem a fundamentação', async () => {
    const c = await cenarioDecisoes(amb);
    const corpo = decisaoValida({ alvo: { indicacaoId: c.indicacaoId } });
    for (const quem of [c.eq.carla, c.eq.rafael, c.eq.bruno]) {
      await decidir(quem, corpo).expect(403);
    }
    await decidir(c.eq.ana, corpo).expect(201);
    const log = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'decisao.registrar' },
    });
    expect(log).toMatchObject({ entidade: 'indicacao', entidadeId: c.indicacaoId });
    expect(JSON.stringify(log.depois)).not.toContain('Descumprimento');
    expect(log.depois).toMatchObject({ tipo: 'ADVERTENCIA', processoSei: '00000.000123/2026-11' });
  });
});
