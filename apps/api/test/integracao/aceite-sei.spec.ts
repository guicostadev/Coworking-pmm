import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { aprovar, cenarioAceite, fixarHoje, soltarHoje } from '../suporte/us3.js';

describe('aceite via SEI (US3-c4, FR-020)', () => {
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
  });

  type Cenario = Awaited<ReturnType<typeof cenarioAceite>>;
  const SEI = '2026.0001/000001-0';
  const registrar = (a: Cenario, processoSei: string = SEI) =>
    a.carla.post(`/api/v1/indicacoes/${a.indicacao.id}/aceite-sei`).send({ processoSei });
  const decidir = (agente: Cenario['rafael'], aceiteId: string, corpo: Record<string, unknown>) =>
    agente.post(`/api/v1/aceites/${aceiteId}/decisao`).send(corpo);
  const situacao = async (a: Cenario) =>
    (await a.bruno.get(`/api/v1/pessoas/${a.pessoa}/situacao`).expect(200)).body;

  async function aprovada() {
    const a = await cenarioAceite(amb);
    await aprovar(a.rafael, a.indicacao.id).expect(200);
    return a;
  }

  it('o número do processo deixa o aceite pendente; o Autorizador aprova e o acesso é liberado', async () => {
    const a = await aprovada();
    const r = await registrar(a).expect(201);
    expect(r.body).toMatchObject({
      forma: 'SEI',
      situacao: 'AGUARDANDO_APROVACAO_GESTOR',
      processoSei: SEI,
    });
    expect(await situacao(a)).toMatchObject({
      liberado: false,
      situacao: 'AGUARDANDO_APROVACAO_GESTOR',
    });

    const d = await decidir(a.rafael, r.body.id, { decisao: 'APROVAR' }).expect(200);
    expect(d.body.situacao).toBe('VALIDO');
    const aceite = await amb.prisma.aceite.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(aceite).toMatchObject({
      situacao: 'VALIDO',
      regimentoId: a.docs.regimentoId,
      termoId: a.docs.termoId,
      processoSei: SEI,
    });
    expect(aceite.decididoPor).not.toBeNull();
    expect(aceite.decididoEm).not.toBeNull();
    expect(aceite.conduzidoPor).not.toBeNull();
    expect(await situacao(a)).toMatchObject({ liberado: true, rotulo: 'Acesso liberado' });
  });

  it('aceite recusado volta para "Aguardando aceite", com o motivo registrado', async () => {
    const a = await aprovada();
    const r = await registrar(a).expect(201);
    const d = await decidir(a.rafael, r.body.id, {
      decisao: 'RECUSAR',
      motivo: 'Processo não localizado',
    }).expect(200);
    expect(d.body).toMatchObject({ situacao: 'RECUSADO', motivoRecusa: 'Processo não localizado' });
    expect(await situacao(a)).toMatchObject({ liberado: false, situacao: 'AGUARDANDO_ACEITE' });
    // Depois da recusa, a equipe pode registrar outro processo.
    await registrar(a, '2026.0002/000002-0').expect(201);
  });

  it('o detalhe da autorização traz o último aceite de cada indicação (telas de aceite)', async () => {
    const a = await aprovada();
    const detalhe = async () =>
      (await a.rafael.get(`/api/v1/autorizacoes/${a.autorizacao.id}`).expect(200)).body
        .indicacoes[0];
    expect((await detalhe()).aceite).toBeNull();

    const r = await registrar(a).expect(201);
    expect((await detalhe()).aceite).toEqual({
      id: r.body.id,
      forma: 'SEI',
      situacao: 'AGUARDANDO_APROVACAO_GESTOR',
      processoSei: SEI,
      motivoRecusa: null,
    });

    await decidir(a.rafael, r.body.id, { decisao: 'APROVAR' }).expect(200);
    expect((await detalhe()).aceite).toMatchObject({ id: r.body.id, situacao: 'VALIDO' });
  });

  it('recusar sem motivo é inválido', async () => {
    const a = await aprovada();
    const r = await registrar(a).expect(201);
    const e = await decidir(a.rafael, r.body.id, { decisao: 'RECUSAR' }).expect(400);
    expect(e.body.erro.codigo).toBe('ENTRADA_INVALIDA');
  });

  it('número de processo fora do formato: PROCESSO_SEI_INVALIDO', async () => {
    const a = await aprovada();
    for (const ruim of ['abc', '12', 'processo 2026']) {
      const e = await registrar(a, ruim).expect(422);
      expect(e.body.erro.codigo).toBe('PROCESSO_SEI_INVALIDO');
    }
    expect(await amb.prisma.aceite.count()).toBe(0);
  });

  it('indicação não aprovada não aceita aceite via SEI (INDICACAO_NAO_APROVADA)', async () => {
    const a = await cenarioAceite(amb);
    const e = await registrar(a).expect(422);
    expect(e.body.erro.codigo).toBe('INDICACAO_NAO_APROVADA');
  });

  it('já existe aceite pendente ou válido das versões vigentes: ACEITE_JA_REGISTRADO', async () => {
    const a = await aprovada();
    await registrar(a).expect(201);
    const e = await registrar(a, '2026.0003/000003-0').expect(409);
    expect(e.body.erro.codigo).toBe('ACEITE_JA_REGISTRADO');
  });

  it('decidir duas vezes o mesmo aceite: ACEITE_JA_DECIDIDO', async () => {
    const a = await aprovada();
    const r = await registrar(a).expect(201);
    await decidir(a.rafael, r.body.id, { decisao: 'APROVAR' }).expect(200);
    const e = await decidir(a.rafael, r.body.id, { decisao: 'APROVAR' }).expect(409);
    expect(e.body.erro.codigo).toBe('ACEITE_JA_DECIDIDO');
  });

  it('aceite inexistente devolve 404', async () => {
    const a = await aprovada();
    await decidir(a.rafael, 'nao-existe', { decisao: 'APROVAR' }).expect(404);
  });

  it('permissões: Atendimento registra mas não decide; Autorizador decide mas não registra; Recepção nenhum', async () => {
    const a = await aprovada();
    const r = await registrar(a).expect(201);
    await decidir(a.carla, r.body.id, { decisao: 'APROVAR' }).expect(403);
    await decidir(a.bruno, r.body.id, { decisao: 'APROVAR' }).expect(403);
    await a.rafael
      .post(`/api/v1/indicacoes/${a.indicacao.id}/aceite-sei`)
      .send({ processoSei: SEI })
      .expect(403);
    await a.bruno
      .post(`/api/v1/indicacoes/${a.indicacao.id}/aceite-sei`)
      .send({ processoSei: SEI })
      .expect(403);
  });

  it('registro e decisão ficam no log de auditoria', async () => {
    const a = await aprovada();
    const r = await registrar(a).expect(201);
    await decidir(a.rafael, r.body.id, { decisao: 'APROVAR' }).expect(200);
    const acoes = (
      await amb.prisma.registroAuditoria.findMany({
        where: { acao: { in: ['aceite.registrar_sei', 'aceite.decidir'] } },
      })
    ).map((l) => l.acao);
    expect(acoes.sort()).toEqual(['aceite.decidir', 'aceite.registrar_sei']);
  });
});
