import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { ManutencaoRepository } from '../../src/modulos/manutencao/manutencao.repository.js';
import { ManutencaoService } from '../../src/modulos/manutencao/manutencao.service.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  criarDocumentos,
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  emitir,
  fixarHoje,
  HOJE,
  soltarHoje,
} from '../suporte/us3.js';
import { criarModalidade, pessoaLiberada, situacaoDe } from '../suporte/us4.js';

describe('revisão de modalidade com data de efeito (US4, FR-024)', () => {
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

  async function cenario(vagasDaNova = 5) {
    const eq = await criarEquipe(amb);
    const docs = await criarDocumentos(eq.ana);
    const edital = await criarEdital(eq.ana, { vagas: 5 });
    const modalidade5x = await criarModalidade(eq.ana, edital.editalId, { vagas: vagasDaNova });
    const organizacaoId = await criarOrganizacao(eq.carla);
    const a = await emitir(eq.carla, { organizacaoId }, edital);
    const p = await pessoaLiberada(amb, eq, docs, a.id, 1, organizacaoId);
    return { eq, docs, edital, modalidade5x, organizacaoId, a, p };
  }
  const revisar = (
    eq: Awaited<ReturnType<typeof criarEquipe>>,
    id: string,
    corpo: Record<string, unknown>,
  ) => eq.rafael.post(`/api/v1/autorizacoes/${id}/revisao-modalidade`).send(corpo);

  it('US4-c3: a nova modalidade vale na data e o histórico guarda as duas', async () => {
    const c = await cenario();
    const antes = await situacaoDe(c.eq.bruno, c.p.pessoaId);
    expect(antes.modalidade?.nome).toBe('Residente 3x');
    expect(antes.turnos).toEqual(['Manhã', 'Tarde']);

    const r = await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
      motivo: 'Aumento da frequência',
    }).expect(201);
    expect(r.body).toMatchObject({
      modalidadeAnteriorId: c.edital.modalidadeId,
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
    });

    // Até a véspera, a antiga; a partir de 01/04, a nova (sem depender do worker).
    fixarHoje('2026-03-31');
    expect((await situacaoDe(c.eq.bruno, c.p.pessoaId)).modalidade?.nome).toBe('Residente 3x');
    fixarHoje('2026-04-01');
    const depois = await situacaoDe(c.eq.bruno, c.p.pessoaId);
    expect(depois.liberado).toBe(true);
    expect(depois.modalidade?.nome).toBe('Residente 5x');
    expect(depois.turnos).toEqual(['Manhã']);

    // O histórico guarda as duas, com motivo e quem aprovou.
    const historico = await amb.prisma.revisaoModalidade.findMany({
      where: { autorizacaoId: c.a.id },
    });
    expect(historico).toHaveLength(1);
    expect(historico[0]).toMatchObject({ motivo: 'Aumento da frequência' });
    expect(historico[0]!.aprovadoPor).toBeTruthy();
  });

  it('a contagem de vagas passa para a nova modalidade quando o efeito começa (worker)', async () => {
    const c = await cenario();
    await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
      motivo: 'Aumento',
    }).expect(201);
    const lida = () =>
      amb.prisma.autorizacao
        .findUniqueOrThrow({ where: { id: c.a.id } })
        .then((x) => x.modalidadeId);
    expect(await lida()).toBe(c.edital.modalidadeId);
    expect(await manutencao.aplicarRevisoesDeModalidade('2026-03-31')).toBe(0);
    expect(await manutencao.aplicarRevisoesDeModalidade('2026-04-01')).toBe(1);
    expect(await lida()).toBe(c.modalidade5x);
    expect(await manutencao.aplicarRevisoesDeModalidade('2026-04-02')).toBe(0);
  });

  it('com efeito hoje, a coluna da contagem de vagas muda na hora', async () => {
    const c = await cenario();
    await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: HOJE,
      motivo: 'Já vale',
    }).expect(201);
    const a = await amb.prisma.autorizacao.findUniqueOrThrow({ where: { id: c.a.id } });
    expect(a.modalidadeId).toBe(c.modalidade5x);
    expect((await situacaoDe(c.eq.bruno, c.p.pessoaId)).modalidade?.nome).toBe('Residente 5x');
  });

  it('uma segunda revisão volta à modalidade original e o histórico fica linear', async () => {
    const c = await cenario();
    await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
      motivo: 'Sobe',
    }).expect(201);
    await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.edital.modalidadeId,
      efeitoEm: '2026-05-01',
      motivo: 'Volta',
    }).expect(201);
    fixarHoje('2026-04-15');
    expect((await situacaoDe(c.eq.bruno, c.p.pessoaId)).modalidade?.nome).toBe('Residente 5x');
    fixarHoje('2026-05-01');
    expect((await situacaoDe(c.eq.bruno, c.p.pessoaId)).modalidade?.nome).toBe('Residente 3x');
    // Data igual ou anterior à última revisão não é aceita.
    const r = await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-20',
      motivo: 'Fora de ordem',
    }).expect(422);
    expect(r.body.erro.codigo).toBe('REVISAO_INVALIDA');
  });

  it('recusa modalidade de outro edital, a mesma modalidade e datas fora da vigência', async () => {
    const c = await cenario();
    const outro = await criarEdital(c.eq.ana, { numero: '02' });
    const r1 = await revisar(c.eq, c.a.id, {
      modalidadeNovaId: outro.modalidadeId,
      efeitoEm: '2026-04-01',
      motivo: 'x',
    }).expect(422);
    expect(r1.body.erro.codigo).toBe('MODALIDADE_DE_OUTRO_EDITAL');

    const r2 = await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.edital.modalidadeId,
      efeitoEm: '2026-04-01',
      motivo: 'x',
    }).expect(422);
    expect(r2.body.erro.codigo).toBe('REVISAO_INVALIDA');

    for (const efeitoEm of ['2025-12-31', '2099-01-01']) {
      const r = await revisar(c.eq, c.a.id, {
        modalidadeNovaId: c.modalidade5x,
        efeitoEm,
        motivo: 'x',
      }).expect(422);
      expect(r.body.erro.codigo).toBe('REVISAO_INVALIDA');
    }
    await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
    }).expect(400);
  });

  it('recusa quando a nova modalidade não tem vagas para as pessoas da autorização', async () => {
    const c = await cenario(1);
    await pessoaLiberada(amb, c.eq, c.docs, c.a.id, 2, c.organizacaoId);
    const r = await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
      motivo: 'Sem espaço',
    }).expect(409);
    expect(r.body.erro.codigo).toBe('SEM_VAGAS');
    expect(await amb.prisma.revisaoModalidade.count()).toBe(0);
  });

  it('só o Autorizador revisa; autorização inexistente dá 404', async () => {
    const c = await cenario();
    await c.eq.carla
      .post(`/api/v1/autorizacoes/${c.a.id}/revisao-modalidade`)
      .send({ modalidadeNovaId: c.modalidade5x, efeitoEm: '2026-04-01', motivo: 'x' })
      .expect(403);
    await c.eq.bruno
      .post(`/api/v1/autorizacoes/${c.a.id}/revisao-modalidade`)
      .send({ modalidadeNovaId: c.modalidade5x, efeitoEm: '2026-04-01', motivo: 'x' })
      .expect(403);
    await revisar(c.eq, 'inexistente', {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
      motivo: 'x',
    }).expect(404);
  });

  it('a revisão é auditada', async () => {
    const c = await cenario();
    await revisar(c.eq, c.a.id, {
      modalidadeNovaId: c.modalidade5x,
      efeitoEm: '2026-04-01',
      motivo: 'Aumento',
    }).expect(201);
    const log = await amb.prisma.registroAuditoria.findMany({
      where: { acao: 'autorizacao.revisar_modalidade', entidadeId: c.a.id },
    });
    expect(log).toHaveLength(1);
  });
});
